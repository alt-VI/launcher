# Windows release build
# Run from PowerShell with Rust MSVC, Node.js and pnpm installed.
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    pnpm install --frozen-lockfile
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed' }
    pnpm exec tauri build --target x86_64-pc-windows-msvc --config native-build.json
    if ($LASTEXITCODE -ne 0) { throw 'Windows build failed' }
    $release = 'target/x86_64-pc-windows-msvc/release'
    New-Item -ItemType Directory -Force -Path 'release-out/windows' | Out-Null
    Copy-Item "$release/alt-vi-launcher.exe" 'release-out/windows/alt-vi-launcher.exe'
    $setup = Get-ChildItem "$release/bundle/nsis/*-setup.exe" | Select-Object -First 1
    if (-not $setup) { throw 'NSIS installer missing' }
    Copy-Item $setup.FullName 'release-out/windows/alt-vi-setup.exe'
    Get-ChildItem 'release-out/windows' | Select-Object Name, Length
} finally {
    Pop-Location
}
