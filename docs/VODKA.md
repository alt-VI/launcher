# VODKA settings

The catalog in `src/vodka-settings.json` follows the VODKA v0.8.1
`crates/larp-game/src/settings.rs` definitions and launcher
`launcher/src-tauri/src/config.rs` launch options. The PS5 Pro overrides
in `src/vodka-presets.json` are adapted from the upstream launcher
`launcher/src/graphics-presets.ts`. VODKA is distributed under GPL-3.0.
See https://github.com/skuza-oss/vodka/tree/v0.8.1 for upstream sources and licensing.

The console selector uses Series X plus overrides for PS5 Pro. Quality
presets adjust the listed settings. Default removes the corresponding
override. Settings are persisted in launcher settings and synchronized to
the selected profile's VODKA title settings file before launch.

Run `scripts/build-native.ps1` from PowerShell to produce the Windows
launcher and NSIS setup in `release-out/windows`. The build requires
Rust's MSVC target, Visual Studio C++ Build Tools, Node.js and pnpm.
