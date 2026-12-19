alt-VI bundled runtime payload
==============================

This directory is the payload that alt-vi-launcher.exe embeds inside itself
(alt-vi-runtime.zip). On first run the launcher extracts it to:

  %LOCALAPPDATA%\alt-vi\runtime\

Layout after extraction:

  runtime/
    scripts/get-runtimes.ps1    Runtime downloader and verifier (VODKA)
    masterlist/servers.json     Embedded fallback masterlist (localhost:7788)
    brand/                      alt:VI theme for the VI:MP NUI frontend
    vodka/                      VODKA compatibility layer (vodka.exe, shaders)
    vimp/                       alt:VI connection mod (vimp.asi, ViceHook.dll, ...)
    sixm/                       SixM desktop component (optional)
    server/                     alt:VI dedicated server binaries
    runtime.json                Written by the launcher on first run

No manual file placement or path configuration is required by the user.
The packaged payload is produced by scripts/build-runtime-bundle.ps1.
