# alt-VI Launcher

> alt:VI is an independent, community-developed project. It is not affiliated with, endorsed by, or associated with Rockstar Games, Take-Two Interactive, or any of their subsidiaries.

A unified launcher for GTA VI multiplayer combining:
- **VODKA** - High-performance Xbox Series compatibility layer
- **VI:MP** - Multiplayer mod with Lua scripting, voice chat, server browser
- **SixM** - Online freeroam with character system (nametags only)

## Features

- 🎮 **Game Launch** - Launch GTA VI through VODKA compatibility layer
- 🌐 **VI:MP Multiplayer** - Browse and join servers, Lua scripting, voice chat
- 👤 **Online Characters** - Nametag system (VI:MP style, no SixM accounts)
- 🎨 **Graphics Settings** - DLSS/FSR/XeSS, HDR, Ray Tracing, Ultrawide
- 🔧 **Mod Management** - ASI, DLL, Lua scripts, VISE integration
- 💾 **Save Profiles** - Isolated profiles per server/game
- 🔄 **Auto-Updates** - Signed update feed with rollback
- 🎨 **Modern UI** - Dark/light theme, responsive design

## Architecture

```
alt-VI Launcher/
├── src/                    # TypeScript frontend (Tauri + Vite)
├── src-tauri/              # Rust backend (Tauri)
├── vimp/                   # VI:MP sources (cloned from VI-MP org)
│   ├── vimp-core/          # Core: launcher, mod (.asi), server, proto, test bot
│   ├── vimp-hook/          # ViceHook fork: game layer, natives, console, overlay
│   ├── vimp-natives/       # GTA VI natives JSON catalog
│   ├── vimp-server-data/   # Example server.cfg, base resources
│   ├── vimp-resources/     # Community/official resources
│   ├── vimp-masterlist/    # Masterlist server
│   ├── vimp-pterodactyl/   # Pterodactyl egg, Docker image
│   └── vimp-brand/         # Brand assets
├── sixm/                   # SixM installer/updater (C# + NSIS)
├── vodka/                  # VODKA launcher + compatibility layer (Rust)
│   ├── crates/             # Rust crates (larp-*)
│   ├── apps/larp/          # Main VODKA executable
│   ├── launcher/           # Original VODKA Tauri launcher
│   └── shaders/            # Replacement HLSL shaders
└── .github/workflows/      # CI/CD pipelines
```

## Prerequisites

- **Windows 10/11 x64**
- **Rust** (latest stable via rustup)
- **Node.js 22+** and **pnpm**
- **Visual Studio Build Tools** with C++ x64 workload
- **Windows SDK** (10.0.19041+)
- **DirectX Shader Compiler (DXC)**
- **NSIS 3** (for installer)
- **.NET 8 SDK** (for SixM installer components)

## Development Setup

```bash
# Clone the repository
git clone https://github.com/alt-VI/launcher.git
cd launcher

# Install Rust dependencies
cargo fetch

# Install frontend dependencies
pnpm install

# Start development server
pnpm dev

# In another terminal, run Tauri
pnpm tauri dev
```

## Building

All build scripts default to using every logical CPU thread for Cargo jobs and
release codegen, and use thin LTO for fast local release builds (override with
`ALTVI_BUILD_JOBS`, `ALTVI_RELEASE_LTO`, or `ALTVI_RELEASE_OPT_LEVEL`).

### Windows (PowerShell)
```powershell
# Full local build: frontend, VODKA, VI:MP, runtime bundle and servers
pwsh -File scripts\build.ps1

# GitHub Release package (Git Bash / WSL): launcher, portable zip, NSIS
# setup .exe and dedicated server packed into one release-out/ zip + SHA-256
bash scripts/build-release.sh
```

### Linux / cross-compile
```bash
# Full local build + portable zip (uses mingw-w64 / cargo-xwin when targeting Windows)
./build.sh

# GitHub Release package (auto-selects cargo-xwin for MSVC launcher and
# mingw-w64 for the dedicated server)
./scripts/build-release.sh
```

### Manual / development
```bash
pnpm install
pnpm build          # tsc --noEmit && vite build
pnpm tauri build --debug
```

Detailed pipeline and toolchain notes: [`docs/BUILD.md`](docs/BUILD.md).

## CI/CD

The project uses GitHub Actions for continuous integration and deployment:

- **Rust Checks**: Formatting, Clippy, Tests, Security Audit
- **Frontend Checks**: TypeScript, Linting, Tests, Build
- **Tauri Build**: Cross-platform binary building
- **Installer Build**: NSIS installer with Authenticode signing
- **Release**: Automatic GitHub Releases with artifacts
- **Update Feed**: Signed update feed generation (SixM style)

## Configuration

Settings are stored in:
- Windows: `%APPDATA%\alt-vi-launcher\settings.json`
- Profiles: `%LOCALAPPDATA%\alt-vi\profiles\`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## License

- Launcher: MPL-2.0
- VODKA components: GPL-3.0-or-later
- VI:MP components: See respective repositories
- SixM components: MPL-2.0

## Credits

- **VODKA** by skuza - High-performance compatibility layer
- **VI:MP** by VI-MP Team - Multiplayer mod for GTA VI
- **SixM** by PlaySixM - Online freeroam platform
- **Tauri** - Desktop app framework
- **Vite** - Frontend build tool

## Links

- [VI:MP Website](https://vimp.app)
- [VODKA Repository](https://github.com/skuza-oss/vodka)
- [SixM Website](https://sixm.win)
- [alt-VI Launcher Repository](https://github.com/alt-VI/launcher)
