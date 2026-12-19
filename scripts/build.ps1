<#
.SYNOPSIS
One-shot Windows build for alt-VI Launcher, the bundled runtime and dedicated servers.

.DESCRIPTION
Produces:
  dist/alt-vi-launcher.exe                       (single-file launcher, runtime embedded)
  dist/alt-vi-server-windows-x64.exe             (Windows dedicated server)
  dist/server/                                   (server.cfg + Linux server if built)
  logs/                                          (complete build logs)

Prerequisites: Rust (stable), Visual Studio Build Tools (MSVC), Node.js + pnpm/npm
(for the frontend), CMake + ViceHook + libopus (only to compile vimp.asi).
Run from a "x64 Native Tools Command Prompt" or normal PowerShell; the MSVC
toolchain is discovered by cargo/cc automatically.
#>
[CmdletBinding()]
param(
    [switch]$SkipFrontend,
    [switch]$SkipVodka,
    [switch]$SkipVimpCli,
    [switch]$SkipVimpClient,
    [switch]$SkipRuntimeBundle,
    [string]$ViceHookDir = "C:\vicehook"
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$src = if (Test-Path (Join-Path $repo 'launcher-src\Cargo.toml')) { Join-Path $repo 'launcher-src' } else { $repo }
$logs = Join-Path $repo 'logs'
$dist = Join-Path $repo 'dist'
New-Item -ItemType Directory -Force -Path $logs, $dist | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'

# ---- Maximum-resource build settings ----
# Use every logical CPU for Cargo jobs and release codegen; thin LTO is much
# faster than fat LTO while producing nearly identical runtime performance.
$totalCores = [Environment]::ProcessorCount
if ($totalCores -lt 1) { $totalCores = 4 }
$buildJobs = if ($env:ALTVI_BUILD_JOBS) { [int]$env:ALTVI_BUILD_JOBS } else { $totalCores }
$env:CARGO_BUILD_JOBS = "$buildJobs"
$env:CARGO_PROFILE_RELEASE_CODEGEN_UNITS = "$buildJobs"
if (-not $env:ALTVI_RELEASE_LTO) { $env:ALTVI_RELEASE_LTO = 'thin' }
$env:CARGO_PROFILE_RELEASE_LTO = $env:ALTVI_RELEASE_LTO
$env:CARGO_PROFILE_RELEASE_OPT_LEVEL = if ($env:ALTVI_RELEASE_OPT_LEVEL) { $env:ALTVI_RELEASE_OPT_LEVEL } else { '3' }
$env:CARGO_PROFILE_RELEASE_PANIC = 'abort'
$env:CARGO_INCREMENTAL = '0'
$env:UV_THREADPOOL_SIZE = "$buildJobs"
if (Get-Command sccache -ErrorAction SilentlyContinue) {
    $env:RUSTC_WRAPPER = 'sccache'
}
Write-Host "Build resources: $buildJobs logical CPU jobs, codegen-units=$buildJobs, LTO=$($env:CARGO_PROFILE_RELEASE_LTO)"

function Step {
    param([string]$Name, [scriptblock]$Body)
    Write-Host ""
    Write-Host "==== $Name ===="
    $log = Join-Path $logs "$stamp-$Name.log"
    $global:LASTEXITCODE = 0
    & $Body *> $log
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED: $Name (exit $LASTEXITCODE). See $log" -ForegroundColor Red
        Get-Content $log -Tail 25
        throw "Build step failed: $Name"
    }
    Write-Host "OK: $Name -> $log"
}

function Find-NodeExe {
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    foreach ($c in @(
        "$env:ProgramFiles\nodejs\node.exe",
        "${env:ProgramFiles(x86)}\nodejs\node.exe",
        "$env:TEMP\altvi-node\node-v22.14.0-win-x64\node.exe"
    )) { if (Test-Path $c) { return $c } }
    return $null
}

# ---- 1. Frontend ----
if (-not $SkipFrontend) {
    $node = Find-NodeExe
    if (-not $node) { throw "Node.js not found. Install Node.js 20+ or pass -SkipFrontend with a prebuilt dist/." }
    $nodeDir = Split-Path -Parent $node
    $env:Path = "$nodeDir;$env:Path"
    $frontLog = Join-Path $logs "$stamp-frontend.log"
    Push-Location $src
    try {
        Write-Host "==== frontend ===="
        # Prefer the repository's package manager when present, else use npm.
        $npm = Join-Path $nodeDir 'npm.cmd'
        $pnpm = Get-Command pnpm -ErrorAction SilentlyContinue
        if ($pnpm) { $pm = $pnpm.Source } elseif (Test-Path $npm) { $pm = $npm } else { $pm = $null }
        if (-not $pm) {
            # node_modules is already present in the repo; call tsc and vite directly.
            & $node "node_modules\typescript\bin\tsc" --noEmit -p tsconfig.json *> $frontLog
            if ($LASTEXITCODE -ne 0) { throw "TypeScript check failed. See $frontLog" }
            & $node "node_modules\vite\bin\vite.js" build *>> $frontLog
            if ($LASTEXITCODE -ne 0) { throw "Vite build failed. See $frontLog" }
        } else {
            if ($pm -like '*pnpm*') {
                if (-not (Test-Path (Join-Path $src 'node_modules'))) {
                    & $pm install --frozen-lockfile --prefer-offline *> $frontLog
                    if ($LASTEXITCODE -ne 0) { & $pm install *>> $frontLog }
                }
                & $pm run build *>> $frontLog
            } else {
                if (-not (Test-Path (Join-Path $src 'node_modules'))) {
                    & $pm install --no-audit --no-fund *> $frontLog
                    if ($LASTEXITCODE -ne 0) { & $pm install --no-audit --no-fund *>> $frontLog }
                }
                & $pm run build *>> $frontLog
            }
            if ($LASTEXITCODE -ne 0) { throw "Frontend build failed. See $frontLog" }
        }
    } finally { Pop-Location }
    Write-Host "OK: frontend -> $frontLog"
}

# ---- 2. VODKA (vodka.exe) ----
if (-not $SkipVodka) {
    $vodkaDir = Join-Path $src 'vodka'
    $env:RUSTUP_TOOLCHAIN = 'stable'
    $vodkaLog = Join-Path $logs "$stamp-vodka.log"
    Push-Location $vodkaDir
    try {
        $env:RUSTUP_TOOLCHAIN = 'stable'
        Write-Host "==== vodka ===="
        cargo build -p larp --bin vodka --release --jobs $env:CARGO_BUILD_JOBS *> $vodkaLog
        if ($LASTEXITCODE -ne 0) { throw "VODKA build failed. See $vodkaLog" }
    } finally { Pop-Location; Remove-Item Env:RUSTUP_TOOLCHAIN -ErrorAction SilentlyContinue }
    Write-Host "OK: vodka -> $vodkaLog"
}

# ---- 3. VI:MP CLI (vimp.exe) ----
if (-not $SkipVimpCli) {
    $vimpDir = Join-Path $src 'vimp\vimp-core'
    $log = Join-Path $logs "$stamp-vimp-cli.log"
    Push-Location $vimpDir
    try {
        Write-Host "==== vimp-cli ===="
        cargo build -p vimp --release --jobs $env:CARGO_BUILD_JOBS *> $log
        if ($LASTEXITCODE -ne 0) { throw "vimp CLI build failed. See $log" }
    } finally { Pop-Location }
    Write-Host "OK: vimp-cli -> $log"
}

# ---- 4. VI:MP client (vimp.asi) via ViceHook ----
if (-not $SkipVimpClient) {
    $vimpDir = Join-Path $src 'vimp\vimp-core'
    if (-not (Test-Path (Join-Path $ViceHookDir 'sdk\inc\main.h'))) {
        Write-Host "Fetching ViceHook and libopus (needed for vimp.asi)..."
        powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $vimpDir 'tools\fetch-vicehook.ps1') -Dest $ViceHookDir *> (Join-Path $logs "$stamp-vicehook.log")
        if ($LASTEXITCODE -ne 0) { throw "fetch-vicehook failed. See logs\$stamp-vicehook.log" }
        powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $vimpDir 'tools\fetch-opus.ps1') *> (Join-Path $logs "$stamp-opus.log")
        if ($LASTEXITCODE -ne 0) { throw "fetch-opus failed. See logs\$stamp-opus.log" }
    }
    $clientLog = Join-Path $logs "$stamp-vimp-client.log"
    Push-Location $vimpDir
    try {
        Write-Host "==== vimp-client (vimp.asi) ===="
        cmake -S client -B build\client -A x64 "-DVICEHOOK_DIR=$ViceHookDir" *> $clientLog
        if ($LASTEXITCODE -ne 0) { throw "CMake configure failed. See $clientLog" }
        cmake --build build\client --config Release *>> $clientLog
        if ($LASTEXITCODE -ne 0) { throw "vimp.asi build failed. See $clientLog" }
    } finally { Pop-Location }
    Write-Host "OK: vimp-client -> $clientLog"
}

# ---- 5. Dedicated server (Windows) ----
Step 'server-windows' {
    Push-Location $src
    try { cargo build -p vimp-server --release --jobs $env:CARGO_BUILD_JOBS } finally { Pop-Location }
}

# ---- 6. Embedded runtime payload ----
if (-not $SkipRuntimeBundle) {
    Write-Host "==== runtime bundle ===="
    & (Join-Path $PSScriptRoot 'build-runtime-bundle.ps1') *> (Join-Path $logs "$stamp-runtime-bundle.log")
    if ($LASTEXITCODE -ne 0) { throw "Runtime bundle failed. See logs\$stamp-runtime-bundle.log" }
    Write-Host "OK: runtime bundle"
}

# ---- 7. Launcher (embeds runtime zip via include_bytes!) ----
Step 'launcher-release' {
    Push-Location $src
    try { cargo build -p alt-vi-launcher --release --features custom-protocol --jobs $env:CARGO_BUILD_JOBS } finally { Pop-Location }
}

# ---- 8. Collect artifacts ----
$launcherExe = Join-Path $src 'target\release\alt-vi-launcher.exe'
$serverExe = Join-Path $src 'target\release\vimp-server.exe'
if (-not (Test-Path $launcherExe)) { throw "Launcher executable missing: $launcherExe" }
if (-not (Test-Path $serverExe)) { throw "Server executable missing: $serverExe" }
Copy-Item -Force $launcherExe (Join-Path $dist 'alt-vi-launcher.exe')
Copy-Item -Force $serverExe (Join-Path $dist 'alt-vi-server-windows-x64.exe')
New-Item -ItemType Directory -Force -Path (Join-Path $dist 'server') | Out-Null
Copy-Item -Force $serverExe (Join-Path $dist 'server\alt-vi-server.exe')
Copy-Item -Force (Join-Path $repo 'scripts\server.cfg') (Join-Path $dist 'server\server.cfg') -ErrorAction SilentlyContinue
Copy-Item -Force (Join-Path $src 'runtime\alt-vi-runtime.zip') (Join-Path $dist 'alt-vi-runtime.zip') -ErrorAction SilentlyContinue
if (Test-Path (Join-Path $repo 'dist-linux\alt-vi-server')) {
    Copy-Item -Force (Join-Path $repo 'dist-linux\alt-vi-server') (Join-Path $dist 'server\alt-vi-server')
}
if (Test-Path (Join-Path $src 'target\release\bundle\nsis')) {
    Copy-Item -Recurse -Force (Join-Path $src 'target\release\bundle\nsis') (Join-Path $dist 'installer')
}

Write-Host ""
Write-Host "BUILD COMPLETE"
Get-ChildItem -Recurse $dist | Select-Object FullName, Length | Format-Table -AutoSize
