# Building alt:VI Launcher

This document records the exact build pipeline, toolchain requirements, raw
log files, and the verification performed for the current artifacts.

## Toolchain used

| Tool | Used for | Location on the build machine |
|------|----------|-------------------------------|
| Rust / Cargo stable (`1.100.1`, MSVC) | launcher, VODKA, VI:MP CLI/server, Linux cross-build | `~/.cargo/bin` |
| Visual Studio 2022 Build Tools (MSVC x64 + CMake integration) | linking, `vimp.asi`, ViceHook | `C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools` |
| CMake 3.31 | ViceHook, `vimp.asi` | `C:\Program Files\CMake\bin` |
| Windows SDK 10.0.26100 (DXC) | VODKA shader compilation | `C:\Program Files (x86)\Windows Kits\10` |
| Node.js 22.14.0 + bundled npm | TypeScript check + Vite frontend build | downloaded portable to `%TEMP%\altvi-node` |
| Rust target `x86_64-unknown-linux-gnu` + Zig 0.13 as C cross-compiler/linker | native Linux dedicated server | `%TEMP%\altvi-zig` (only for cross-building from Windows; on Linux use the system compiler) |

No Node.js installation was present on the machine, so the portable Node zip
was fetched only to run `tsc` and `vite build`. On a normal developer machine
`pnpm install && pnpm build` (or `npm run build`) does the same thing.

## Reproducible commands

### 1. Frontend (`launcher-src/dist`)

```powershell
cd launcher-src
node node_modules\typescript\bin\tsc --noEmit -p tsconfig.json
node node_modules\vite\bin\vite.js build
```

`tsc` exits 0; Vite emits:

```
dist/index.html
dist/assets/main-CShZ10wk.css   20.19 kB
dist/assets/main-ojaKBp2u.js   116.64 kB
```

The UI was rebuilt after the Play page was replaced with the 3-step flow and
the Servers page was replaced with the alt:VI masterlist browser.

### 2. VODKA (`vodka.exe` + compiled shaders)

```powershell
cd launcher-src\vodka
$env:RUSTUP_TOOLCHAIN = 'stable'     # checkout pins 1.98.1; stable 1.100.1 also builds cleanly
cargo build -p larp --bin vodka --release
```

Outputs:

- `launcher-src/vodka/target/x86_64-pc-windows-msvc/release/vodka.exe`
  (35,977,216 bytes, VODKA v0.8.1)
- `launcher-src/vodka/target/shader-replace/` (197 compiled shader files,
  including `nvidia-od/`), emitted by the build.

### 3. VI:MP CLI (`vimp.exe`)

```powershell
cd launcher-src\vimp\vimp-core
cargo build -p vimp --release
```

Output: `target/release/vimp.exe` (4,622,848 bytes).

### 4. VI:MP client (`vimp.asi`), ViceHook and libopus

```powershell
cd launcher-src\vimp\vimp-core
powershell -ExecutionPolicy Bypass -File tools\fetch-vicehook.ps1 -Dest C:\vicehook
powershell -ExecutionPolicy Bypass -File tools\fetch-opus.ps1
cmake -S client -B build\client -A x64 -DVICEHOOK_DIR=C:\vicehook
cmake --build build\client --config Release
```

Outputs used by the bundle:

- `build/client/Release/vimp.asi` (4,016,128 bytes)
- `C:\vicehook\build\Release\ViceHook.dll` (920,064 bytes)
- `C:\vicehook\build\Release\xinput1_4.dll` (183,296 bytes, loader)

`fetch-vicehook.ps1` fetched the pinned ViceHook commit from
`ACDevkit/vicehook`, applied the `third_party/vicehook-patches`, and built
`ViceHook` and `ViceHookLoader` with MSVC.

### 5. Dedicated servers

Windows:

```powershell
cd launcher-src
cargo build -p vimp-server --release
# -> target/release/vimp-server.exe
```

Linux (native x86_64 ELF, built from Windows with Zig as cross linker):

```powershell
rustup target add x86_64-unknown-linux-gnu
# wrappers call: zig cc -target x86_64-linux-gnu (strips cc-rs' --target=...)
$env:CC_x86_64_unknown_linux_gnu  = "$env:TEMP\altvi-zigwrap\zigcc.cmd"
$env:AR_x86_64_unknown_linux_gnu  = "$env:TEMP\altvi-zigwrap\zigar.cmd"
$env:CXX_x86_64_unknown_linux_gnu = "$env:TEMP\altvi-zigwrap\zigcxx.cmd"
$env:CARGO_TARGET_X86_64_UNKNOWN_LINUX_GNU_LINKER = "$env:TEMP\altvi-zigwrap\zigcc.cmd"
cargo build -p vimp-server --release --target x86_64-unknown-linux-gnu
# -> target/x86_64-unknown-linux-gnu/release/vimp-server
```

On Linux the standard command is simply:

```bash
./scripts/build-server-linux.sh
# equivalent to: cargo build -p vimp-server --release; cp target/release/vimp-server dist-linux/alt-vi-server
```

The Linux artifact starts with the ELF magic `7F 45 4C 46`
(`x86-64`, dynamically linked against glibc via Zig's glibc stubs).

### 6. Embedded runtime payload

```powershell
pwsh -File scripts\build-runtime-bundle.ps1
```

Stages `vodka.exe`, the 197 `shader-replace` files, `vimp.exe`, `vimp.asi`,
`ViceHook.dll`, `loader/xinput1_4.dll`, `alt-vi-server.exe`, `server.cfg`,
`get-runtimes.ps1`, the alt:VI NUI theme, the fallback masterlist and
`README.txt`, then zips them to `launcher-src/runtime/alt-vi-runtime.zip`.

Current archive (VODKA v0.8.1): **28,052,485 bytes**,
SHA-256 `A7EE2ADE1E1EBABD72289315F15C8FCA286B935612B3B8A27A0C7C68E64F3583`.

The launcher embeds this file at compile time:

```rust
// launcher-src/src-tauri/src/commands/runtime.rs
pub const RUNTIME_ARCHIVE: &[u8] =
    include_bytes!(concat!(env!("CARGO_MANIFEST_DIR"), "/../runtime/alt-vi-runtime.zip"));
```

and extracts it on startup to `%LOCALAPPDATA%\alt-vi\runtime` whenever its
SHA-256 differs from the `.bundle-stamp` on disk.

### 7. Launcher (`alt-vi-launcher.exe`)

```powershell
cd launcher-src
cargo build -p alt-vi-launcher --release --features custom-protocol
```

This uses the already-built `dist/` frontend; the Tauri `beforeBuildCommand`
is not invoked by a direct `cargo build`. Output:
`launcher-src/target/release/alt-vi-launcher.exe`.

On Linux the launcher and `vimp-server.exe` are cross-compiled with
`cargo-xwin` (see the repository root `AGENTS.md`). The NSIS installer is built
directly with `makensis alt-vi-setup.nsi`, packaging the refreshed portable
directory (`build-out-windows/alt-vi-launcher-portable/`) into
`alt-vi-setup.exe`.

### 8. One-shot script

`scripts/build.ps1` runs all of the above in order, writing a timestamped log
per step under `logs/`, and copies the final artifacts to `dist/`.
Useful switches when some inputs already exist:
`-SkipFrontend`, `-SkipVodka`, `-SkipVimpCli`, `-SkipVimpClient`,
`-SkipRuntimeBundle`, `-ViceHookDir <path>`.

## Raw build logs (`logs/`)

| Log | Step | Result |
|-----|------|--------|
| `logs/vodka-release.log` | `cargo build -p larp --bin vodka --release` | `Finished release profile` (7m 05s), exit 0 |
| `logs/vimp-cli-release.log` | `cargo build -p vimp --release` | `Finished release profile` (1m 05s), exit 0 |
| `logs/vimp-client-release.log` | CMake configure+build `vimp.asi` | `vimp.asi` + tests built, exit 0 |
| `logs/vicehook-build.log` | `tools/fetch-vicehook.ps1` (fetch + patch + MSVC build) | `ViceHook.dll`, `xinput1_4.dll` built, exit 0 |
| `logs/libopus-fetch.log` | `tools/fetch-opus.ps1` | libopus 1.5.2 in `third_party/opus`, exit 0 |
| `logs/server-windows-release.log` | `cargo build -p vimp-server --release` | `Finished release profile` (1m 07s), exit 0 |
| `logs/server-linux-cross-release.log` | `cargo build -p vimp-server --release --target x86_64-unknown-linux-gnu` | `Finished release profile` (1m 32s), exit 0 |
| `logs/runtime-bundle.log` | `scripts/build-runtime-bundle.ps1` | zip contents + SHA-256 listed |
| `logs/launcher-release.log` | `cargo build -p alt-vi-launcher --release --features custom-protocol` | `Finished release profile`, exit 0 |
| `logs/launcher-check.log` | `cargo check -p alt-vi-launcher --features custom-protocol` | exit 0 (warnings only) |

## Zero-configuration verification checklist

- [x] Runtime payload is embedded via `include_bytes!` in the launcher binary.
- [x] First-run `setup()` calls `ensure_runtime_layout()` silently (no dialogs).
- [x] Extracted layout: `vodka/` (exe + `shader-replace/` + `mods/` +
      `scripts/get-runtimes.ps1` + `runtimes/`), `vimp/` (exe, asi, DLLs,
      loader), `server/`, `scripts/`, `brand/`, `masterlist/`.
- [x] Game path is auto-detected and persisted on first run.
- [x] VODKA/VI:MP/SixM folder pickers and prompts were removed from the UI
      and from the Tauri command surface (`select_vodka_directory` deleted).
- [x] Play page exposes exactly three actions: Get Runtimes, Prepare Shaders,
      Play / Multiplayer.
- [x] `run_get_runtimes` invokes the bundled `get-runtimes.ps1` with all seven
      components and returns `{ success, output }` for the UI log panel.
- [x] `prepare_shaders` invokes bundled `vodka.exe prepare-shaders <game>
      --pipelines` with isolated `LARP_DATA_DIR` / `LARP_CACHE_DIR`.
- [x] Server browser calls only `get_masterlist` → `alt-VI/masterlist`.
- [x] `join_masterlist_server` writes the server into the mod config and
      launches VODKA with the alt:VI connection mod and `VIMP_SERVER=host:port`.
- [x] `masterlist/servers.json` is pre-populated with `localhost:7788`.
- [x] Windows launcher, Windows server and Linux server binaries are compiled
      and placed in `dist/` and `dist-linux/`.
- [x] No manual file placement or path configuration is required for players:
      distribute `alt-vi-launcher.exe` alone.

## Final artifacts (`dist/`)

| File | Size (bytes) | SHA-256 |
|------|-------------:|---------|
| `alt-vi-launcher.exe` | 43,354,624 | `D9C54A9930B82F4810E098C5E842B4733F768ECBD9E369A8D883CEC1E4C67878` |
| `alt-vi-runtime.zip` | 28,052,485 | `A7EE2ADE1E1EBABD72289315F15C8FCA286B935612B3B8A27A0C7C68E64F3583` |
| `alt-vi-launcher-portable.zip` | 36,432,863 | `B40A95B7FD06661D2F23B40FD3950DBBC5457F57D7AB048B82F6EEF326A75FCF` |
| `alt-vi-setup.exe` | 36,712,172 | `51A25F47A1A8C6D19B69E52840DFE058D6365FDC4D9C96AA6AA9252279820ACA` |
| `alt-vi-server-windows-x64.exe` | 4,094,976 | `CEBA7BBB7D58BA0742D66F6E9F831C66E6869DB080A4DDEDF0490B87097618E2` |
| `server/alt-vi-server.exe` | 4,094,976 | `CEBA7BBB7D58BA0742D66F6E9F831C66E6869DB080A4DDEDF0490B87097618E2` |
| `server/alt-vi-server` (Linux ELF x86-64) | 4,356,288 | `55F52CF01603FFA4D098185F3956FB2FB620FCA256D6B5C4B1D3C90A6AFF457A` |
| `server/server.cfg` | 255 | `03978378CFB47DC8BFF39BA3A866EB7D10CCE60DA05112598D4A3D7D6E06A7FD` |

### First-run extraction test (performed)

`dist/alt-vi-launcher.exe` was started on a clean profile (no existing
`%LOCALAPPDATA%\alt-vi\runtime`). After 10 seconds, with no user interaction,
the runtime directory contained:

```
.bundle-stamp, README.txt, runtime.json,
brand/, masterlist/, scripts/, server/, sixm/, vimp/, vodka/
vodka/vodka.exe                 present
vimp/vimp.exe                   present
scripts/get-runtimes.ps1        present
vodka/shader-replace/*          197 compiled shader files
```

The process was then stopped. This confirms the single executable provisions
the complete runtime silently on first launch.

## Known limitations / notes

- The original Windows build machine did not have `makensis` (NSIS) or the
  .NET SDK installed, so that historical pass did not generate an installer.
  The current Linux cross-build environment has `makensis` 3.10 and builds
  `alt-vi-setup.exe` from `alt-vi-setup.nsi`; its payload was verified to match
  the refreshed portable package (`alt-vi-launcher.exe`, `vimp-server.exe`,
  `dist/`).
- VODKA's checkout pins Rust 1.98.1 via `rust-toolchain.toml`; overriding to
  `stable` (1.100.1) built successfully. On a machine with the pinned
  toolchain installed, no override is needed.
- The server-side `vimp-server` is the GPL-3.0-or-later VI:MP dedicated
  server; keep its licence and source offer with server distribution.
- The bundled VODKA/VI:MP client retains their upstream licences (GPL-3.0-or-later
  for VODKA and VI:MP, MIT for ViceHook); licence texts are included in the
  staged runtime.
