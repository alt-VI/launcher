<#
.SYNOPSIS
Stages the bundled runtime payload and creates launcher-src/runtime/alt-vi-runtime.zip.

.DESCRIPTION
The alt-VI Launcher embeds `alt-vi-runtime.zip` into alt-vi-launcher.exe at compile
time (see src-tauri/src/commands/runtime.rs). On first run the executable extracts
it silently to %LOCALAPPDATA%\alt-vi\runtime, giving a zero-configuration install.

Sources (override with parameters when needed):
  - Vodka:   launcher-src/vodka/target/release/vodka.exe (or -VodkaExe)
  - Vimp:    launcher-src/vimp/vimp-core/target/release/vimp.exe + built client files
             (vimp.asi, ViceHook.dll, loader/xinput1_4.dll), or -VimpDir
  - Server:  launcher-src/target/release/vimp-server.exe (copied as alt-vi-server.exe)
  - Scripts: launcher-src/vodka/scripts/get-runtimes.ps1
  - Brand:   launcher-src/runtime/brand
  - Masterlist: launcher-src/runtime/masterlist/servers.json (localhost:7788 default)
#>
[CmdletBinding()]
param(
    [string]$VodkaExe,
    [string]$VodkaDir,
    [string]$VimpExe,
    [string]$VimpDir,
    [string]$ServerExe,
    [string]$SixmDir,
    [string]$NodeExe
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$launcherSrc = if (Test-Path (Join-Path $repo 'launcher-src\Cargo.toml')) { Join-Path $repo 'launcher-src' } else { $repo }
$runtime = Join-Path $launcherSrc 'runtime'
$stage = Join-Path $env:TEMP ("altvi-runtime-stage-" + [guid]::NewGuid().ToString('N'))
$zip = Join-Path $runtime 'alt-vi-runtime.zip'

function Find-Node {
    param([string]$Hint)
    if ($Hint -and (Test-Path $Hint)) { return (Resolve-Path $Hint).Path }
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        "$env:ProgramFiles\nodejs\node.exe",
        "${env:ProgramFiles(x86)}\nodejs\node.exe",
        "$env:TEMP\altvi-node\node-v22.14.0-win-x64\node.exe"
    )
    foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
    return $null
}

function Copy-IfExists {
    param([string]$Source, [string]$Destination, [switch]$Required)
    if (Test-Path -LiteralPath $Source -PathType Leaf) {
        $parent = Split-Path -Parent $Destination
        if ($parent) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
        Copy-Item -LiteralPath $Source -Destination $Destination -Force
        Write-Host "  + $Source"
        return $true
    }
    if ($Required) { throw "Required artifact not found: $Source" }
    Write-Warning "Missing (skipped): $Source"
    return $false
}

Write-Host "Staging alt-VI runtime payload..."
New-Item -ItemType Directory -Force -Path $stage | Out-Null

# ---- Canonical payload files (always present) ----
foreach ($sub in @('scripts', 'masterlist', 'brand')) {
    $src = Join-Path $runtime $sub
    if (-not (Test-Path $src)) { throw "Missing payload directory: $src" }
    Copy-Item -Recurse -Force $src (Join-Path $stage $sub)
}

# Refresh get-runtimes.ps1 from the VODKA source tree when present.
$srcScript = Join-Path $launcherSrc 'vodka\scripts\get-runtimes.ps1'
if (Test-Path $srcScript) {
    Copy-Item -Force $srcScript (Join-Path $stage 'scripts\get-runtimes.ps1')
}

# ---- VODKA ----
if (-not $VodkaExe -and -not $VodkaDir) {
    $candidate = Join-Path $launcherSrc 'vodka\target\release\vodka.exe'
    if (Test-Path $candidate) { $VodkaDir = Join-Path $launcherSrc 'vodka\target\release' }
}
$vodkaStage = Join-Path $stage 'vodka'
New-Item -ItemType Directory -Force -Path $vodkaStage | Out-Null
if ($VodkaDir -and (Test-Path $VodkaDir)) {
    Get-ChildItem -LiteralPath $VodkaDir -File | Where-Object {
        $_.Name -match '^(vodka\.exe|vodka-launcher\.exe|.*\.dll)$'
    } | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $vodkaStage $_.Name) -Force
        Write-Host "  + $($_.FullName)"
    }
    # Optional support folders produced beside vodka.exe
    foreach ($dir in @('shader-replace', 'mods')) {
        $p = Join-Path $VodkaDir $dir
        if (Test-Path $p) { Copy-Item -Recurse -Force $p (Join-Path $vodkaStage $dir) }
    }
} elseif ($VodkaExe) {
    Copy-IfExists $VodkaExe (Join-Path $vodkaStage 'vodka.exe') -Required
} else {
    Write-Warning "vodka.exe was not found. Build it first (scripts\build.ps1) or pass -VodkaExe/-VodkaDir."
}
New-Item -ItemType Directory -Force -Path (Join-Path $vodkaStage 'scripts'), (Join-Path $vodkaStage 'mods'), (Join-Path $vodkaStage 'runtimes'), (Join-Path $vodkaStage 'shader-replace') | Out-Null
Copy-Item -Force (Join-Path $stage 'scripts\get-runtimes.ps1') (Join-Path $vodkaStage 'scripts\get-runtimes.ps1')
# Compiled replacement shaders (VODKA's build output, beside the cargo target).
$vodkaTarget = if ($VodkaDir) { Split-Path -Parent $VodkaDir } else { Join-Path $launcherSrc 'vodka\target' }
$shaderOutput = Join-Path $vodkaTarget 'shader-replace'
if (Test-Path $shaderOutput) {
    Copy-Item -Recurse -Force (Join-Path $shaderOutput '*') (Join-Path $vodkaStage 'shader-replace')
    $shaderCount = (Get-ChildItem -Recurse -File (Join-Path $vodkaStage 'shader-replace') | Measure-Object).Count
    Write-Host "  + $shaderCount replacement shader files"
} else {
    Write-Warning "Compiled shader-replace folder not found at $shaderOutput"
}
foreach ($doc in @('LICENSE', 'README.md', 'CHANGELOG.md')) {
    $srcDoc = Join-Path $launcherSrc "vodka\$doc"
    if (Test-Path $srcDoc) { Copy-Item -Force $srcDoc (Join-Path $vodkaStage "VODKA-$doc") }
}

# ---- alt:VI connection mod (VI:MP client) ----
if (-not $VimpDir) {
    $candidate = Join-Path $launcherSrc 'vimp\vimp-core\target\release'
    if ((Test-Path (Join-Path $candidate 'vimp.exe')) -or (Test-Path (Join-Path $launcherSrc 'vimp\vimp-core\build\client\Release\vimp.asi'))) {
        $VimpDir = $candidate
    }
}
$vimpStage = Join-Path $stage 'vimp'
New-Item -ItemType Directory -Force -Path $vimpStage | Out-Null
if ($VimpExe) { Copy-IfExists $VimpExe (Join-Path $vimpStage 'vimp.exe') -Required | Out-Null }
if ($VimpDir) {
    $rel = Join-Path $VimpDir 'target\release'
    if (-not (Test-Path $rel)) { $rel = $VimpDir }
    Copy-IfExists (Join-Path $rel 'vimp.exe') (Join-Path $vimpStage 'vimp.exe') | Out-Null
    Copy-IfExists (Join-Path $rel 'vimp-server.exe') (Join-Path $vimpStage 'vimp-server.exe') | Out-Null
    Copy-IfExists (Join-Path $rel 'ViceHook.dll') (Join-Path $vimpStage 'ViceHook.dll') | Out-Null
    Copy-IfExists (Join-Path $rel 'loader\xinput1_4.dll') (Join-Path $vimpStage 'loader\xinput1_4.dll') | Out-Null
    $builtClient = Join-Path $launcherSrc 'vimp\vimp-core\build\client\Release\vimp.asi'
    Copy-IfExists $builtClient (Join-Path $vimpStage 'vimp.asi') | Out-Null
    # Optional runtime assets beside the released executable
    foreach ($name in @('vimp.asi', 'ViceHook.dll', 'ViceHookLoader.dll', 'xinput1_4.dll')) {
        Copy-IfExists (Join-Path $rel $name) (Join-Path $vimpStage $name) | Out-Null
    }
    foreach ($dir in @('resources', 'launcher', 'personal', 'cs', 'js')) {
        $p = Join-Path $rel $dir
        if (Test-Path $p) { Copy-Item -Recurse -Force $p (Join-Path $vimpStage $dir) }
    }
}

# ---- SixM component (optional) ----
$sixmStage = Join-Path $stage 'sixm'
New-Item -ItemType Directory -Force -Path $sixmStage | Out-Null
if ($SixmDir -and (Test-Path $SixmDir)) {
    Copy-Item -Recurse -Force (Join-Path $SixmDir '*') $sixmStage
}

# ---- Dedicated server ----
$serverStage = Join-Path $stage 'server'
New-Item -ItemType Directory -Force -Path $serverStage | Out-Null
if (-not $ServerExe) {
    $candidate = Join-Path $launcherSrc 'target\release\vimp-server.exe'
    if (Test-Path $candidate) { $ServerExe = $candidate }
}
if ($ServerExe) {
    Copy-IfExists $ServerExe (Join-Path $serverStage 'alt-vi-server.exe') -Required | Out-Null
    # The launcher's older finder also recognises vimp-server.exe.
    Copy-Item -LiteralPath $ServerExe -Destination (Join-Path $serverStage 'vimp-server.exe') -Force
} else {
    Write-Warning "Dedicated server executable not found; build vimp-server first."
}
# Ship an example server.cfg for the local default server (localhost:7788).
@"
# alt:VI dedicated server configuration (Windows: alt-vi-server.exe, Linux: alt-vi-server)
# Start: alt-vi-server.exe --cfg server.cfg   (or ./alt-vi-server --cfg server.cfg)
endpoint_add_udp 0.0.0.0:7788
sv_hostname "alt:VI Local Server"
sv_maxclients 32
# sv_password "changeme"
vimp_spawn 0,0,0,0
"@ | Set-Content -Path (Join-Path $serverStage 'server.cfg') -Encoding UTF8

# ---- Copy README ----
if (Test-Path (Join-Path $runtime 'README.txt')) {
    Copy-Item -Force (Join-Path $runtime 'README.txt') (Join-Path $stage 'README.txt')
}

# ---- Zip ----
if (Test-Path $zip) { Remove-Item -Force $zip }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)
Remove-Item -Recurse -Force $stage

$hash = (Get-FileHash -Algorithm SHA256 $zip).Hash
$item = Get-Item $zip
Write-Host ""
Write-Host "Built $($item.FullName)"
Write-Host "  Size:   $($item.Length) bytes"
Write-Host "  SHA256: $hash"

$archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
$archive.Entries | ForEach-Object { Write-Host ("  {0,10}  {1}" -f $_.Length, $_.FullName) }
$archive.Dispose()
