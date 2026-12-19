<#
.SYNOPSIS
Copies the compiled artifacts and logs into dist/ and dist-linux/.
Run after the individual build steps (or at the end of scripts/build.ps1).
#>
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$src = if (Test-Path (Join-Path $repo 'launcher-src\Cargo.toml')) { Join-Path $repo 'launcher-src' } else { $repo }
$dist = Join-Path $repo 'dist'
$distLinux = Join-Path $repo 'dist-linux'
New-Item -ItemType Directory -Force -Path $dist, (Join-Path $dist 'server'), (Join-Path $dist 'installer'), $distLinux, (Join-Path $distLinux 'server') | Out-Null

function Copy-Required([string]$From, [string]$To) {
    if (-not (Test-Path $From)) { throw "Missing artifact: $From" }
    Copy-Item -LiteralPath $From -Destination $To -Force
    $f = Get-Item $To
    Write-Host ("  {0}  ({1:N0} bytes)" -f $f.FullName, $f.Length)
}

Copy-Required (Join-Path $src 'target\release\alt-vi-launcher.exe') (Join-Path $dist 'alt-vi-launcher.exe')
Copy-Required (Join-Path $src 'target\release\vimp-server.exe') (Join-Path $dist 'alt-vi-server-windows-x64.exe')
Copy-Required (Join-Path $src 'target\release\vimp-server.exe') (Join-Path $dist 'server\alt-vi-server.exe')
Copy-Required (Join-Path $src 'runtime\alt-vi-runtime.zip') (Join-Path $dist 'alt-vi-runtime.zip')
Copy-Required (Join-Path $repo 'scripts\server.cfg') (Join-Path $dist 'server\server.cfg')

$linux = Join-Path $src 'target\x86_64-unknown-linux-gnu\release\vimp-server'
if (-not (Test-Path $linux)) { $linux = Join-Path $repo 'dist-linux\alt-vi-server' }
if (Test-Path $linux) {
    Copy-Required $linux (Join-Path $dist 'server\alt-vi-server')
    Copy-Required $linux (Join-Path $distLinux 'alt-vi-server')
    Copy-Required $linux (Join-Path $distLinux 'server\alt-vi-server')
    Copy-Item -Force (Join-Path $repo 'scripts\server.cfg') (Join-Path $distLinux 'server.cfg')
    Copy-Item -Force (Join-Path $repo 'scripts\server.cfg') (Join-Path $distLinux 'server\server.cfg')
} else {
    Write-Warning 'Linux server binary not found (run scripts/build-server-linux.sh on Linux).'
}

$nsis = Join-Path $src 'target\release\bundle\nsis'
if (Test-Path $nsis) {
    Copy-Item -Recurse -Force (Join-Path $nsis '*') (Join-Path $dist 'installer')
}

Write-Host "Artifacts collected in $dist"
