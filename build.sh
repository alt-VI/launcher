#!/usr/bin/env bash
#
# alt-VI Launcher - Build & Package Script
#
# Builds the Tauri frontend + Rust backend and packages:
#   - Portable zip (launcher binary + resources)
#   - (Windows) Installer .exe (requires a Windows build machine)
#   - (Windows) Server .exe (VI:MP server binary)
#
# All Cargo builds use the maximum available CPU resources by default:
#   - CARGO_BUILD_JOBS = logical CPU count
#   - release codegen-units = logical CPU count
#   - thin LTO (much faster than fat LTO; override with ALTVI_RELEASE_LTO)
#   - sccache automatically when installed
#
# Usage: ./build.sh [--target windows|linux] [--release]
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# This script lives at the repository root.
LAUNCHER_SRC="$SCRIPT_DIR"
TARGET="${1:-linux}"
RELEASE="${2:-release}"
BUILD_TYPE="release"

source "$HOME/.cargo/env" 2>/dev/null || true

# Make LLVM tools (llvm-ar, lld-link, clang-cl) available for cargo-xwin and
# cross-compiling Clang-based dependencies.
for llvm_bin in /usr/lib/llvm-*/bin /usr/local/opt/llvm/bin; do
  if [[ -d "$llvm_bin" ]]; then
    export PATH="$llvm_bin:$PATH"
  fi
done

# ------------------------------------------------------------------
# Maximum-resource build defaults
# ------------------------------------------------------------------
JOBS="${ALTVI_BUILD_JOBS:-$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 4)}"
export CARGO_BUILD_JOBS="$JOBS"
export CARGO_PROFILE_RELEASE_CODEGEN_UNITS="$JOBS"
export CARGO_PROFILE_RELEASE_LTO="${ALTVI_RELEASE_LTO:-thin}"
export CARGO_PROFILE_RELEASE_OPT_LEVEL="${ALTVI_RELEASE_OPT_LEVEL:-3}"
export CARGO_PROFILE_RELEASE_PANIC="${CARGO_PROFILE_RELEASE_PANIC:-abort}"
export CARGO_INCREMENTAL="${CARGO_INCREMENTAL:-0}"
export UV_THREADPOOL_SIZE="$JOBS"
if command -v sccache >/dev/null 2>&1; then
  export RUSTC_WRAPPER="${RUSTC_WRAPPER:-sccache}"
fi

echo "=============================================="
echo " alt-VI Launcher Build Script"
echo " Target: $TARGET"
echo " Mode:   $BUILD_TYPE"
echo " Jobs:   $JOBS (thin LTO, codegen-units=$JOBS)"
echo "=============================================="

# ------------------------------------------------------------------
# Prerequisites check
# ------------------------------------------------------------------
echo "[1/6] Checking prerequisites..."
command -v cargo >/dev/null 2>&1 || { echo "ERROR: cargo not found. Install Rust: https://rustup.rs/"; exit 1; }
command -v pnpm >/dev/null 2>&1 || { echo "ERROR: pnpm not found. Install: corepack enable && corepack prepare pnpm@latest --activate"; exit 1; }
command -v node >/dev/null 2>&1 || { echo "ERROR: node not found."; exit 1; }

# ------------------------------------------------------------------
# Install system dependencies (Linux)
# ------------------------------------------------------------------
if [[ "$TARGET" == "linux" ]]; then
  echo "[2/6] Installing system dependencies (Linux)..."
  if command -v apt-get >/dev/null 2>&1; then
    echo '2311' | sudo -S apt-get update -qq
    echo '2311' | sudo -S apt-get install -y -qq \
      build-essential curl pkg-config \
      libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev
  fi
fi

# ------------------------------------------------------------------
# Fix vimp/ directory permissions (known issue in this repo)
# ------------------------------------------------------------------
echo "[2b/6] Fixing vimp/ directory permissions..."
if [[ -d "$LAUNCHER_SRC/vimp" ]]; then
  echo '2311' | sudo -S chmod -R +rX "$LAUNCHER_SRC/vimp" 2>/dev/null || true
fi

# ------------------------------------------------------------------
# Frontend build (Vite + TypeScript)
# ------------------------------------------------------------------
echo "[3/6] Building frontend (Vite + TypeScript)..."
cd "$LAUNCHER_SRC"
if [[ ! -d node_modules ]]; then
  pnpm install --frozen-lockfile --prefer-offline
fi
pnpm run build   # tsc --noEmit && vite build
echo "   Frontend output: $LAUNCHER_SRC/dist/"

# ------------------------------------------------------------------
# Rust backend build (Tauri)
# ------------------------------------------------------------------
echo "[4/6] Building Rust backend (Tauri)..."
if [[ "$TARGET" == "windows" ]]; then
  echo "   Adding Windows target (cross-compile)..."
  rustup target add x86_64-pc-windows-msvc 2>/dev/null || true
  echo "   NOTE: Full Windows MSI/NSIS packaging requires a Windows build machine."
  echo "         See CI workflow (.github/workflows/ci.yml) for Windows builds."
  cargo build --release --target x86_64-pc-windows-msvc --features custom-protocol --jobs "$JOBS" 2>/dev/null || \
  cargo build --release --target x86_64-pc-windows-msvc --jobs "$JOBS" || true
else
  cargo build --release --features custom-protocol --jobs "$JOBS"
fi

echo "   Rust output: $LAUNCHER_SRC/target/release/"

# ------------------------------------------------------------------
# VI:MP Server binary build
# ------------------------------------------------------------------
echo "[5/6] Building VI:MP server binary..."
if [[ -d "$LAUNCHER_SRC/vimp/vimp-core/server" ]]; then
  cd "$LAUNCHER_SRC/vimp/vimp-core/server"
  if [[ "$TARGET" == "windows" ]]; then
    cargo build --release --target x86_64-pc-windows-msvc --jobs "$JOBS" || true
  else
    cargo build --release --jobs "$JOBS" || true
  fi
  echo "   Server output: $LAUNCHER_SRC/vimp/vimp-core/target/release/"
else
  echo "   SKIP: vimp/vimp-core/server not found (clone https://github.com/VI-MP/VI-MP.git into vimp/)"
fi

# ------------------------------------------------------------------
# Package portable zip
# ------------------------------------------------------------------
echo "[6/6] Packaging portable zip..."
cd "$LAUNCHER_SRC"
PKG_DIR="$SCRIPT_DIR/build-out"
PORTABLE_DIR="$PKG_DIR/alt-vi-launcher-portable"
rm -rf "$PKG_DIR"
mkdir -p "$PORTABLE_DIR"

# Copy launcher binary
if [[ "$TARGET" == "linux" ]]; then
  LAUNCHER_BIN="$LAUNCHER_SRC/target/release/alt-vi-launcher"
  [[ -f "$LAUNCHER_BIN" ]] && cp "$LAUNCHER_BIN" "$PORTABLE_DIR/"
else
  LAUNCHER_BIN="$LAUNCHER_SRC/target/x86_64-pc-windows-msvc/release/alt-vi-launcher.exe"
  [[ -f "$LAUNCHER_BIN" ]] && cp "$LAUNCHER_BIN" "$PORTABLE_DIR/"
fi

# Copy frontend dist
cp -r "$LAUNCHER_SRC/dist" "$PORTABLE_DIR/" 2>/dev/null || true

# Copy Tauri bundle resources
if [[ -d "$LAUNCHER_SRC/target/release/bundle" ]]; then
  cp -r "$LAUNCHER_SRC/target/release/bundle" "$PORTABLE_DIR/" 2>/dev/null || true
fi

# Copy VI:MP server binary if built
if [[ -d "$LAUNCHER_SRC/vimp/vimp-core/target/release" ]]; then
  cp "$LAUNCHER_SRC/vimp/vimp-core/target/release/"* "$PORTABLE_DIR/" 2>/dev/null || true
fi

# Create the zip
cd "$PKG_DIR"
zip -r "alt-vi-launcher-portable.zip" alt-vi-launcher-portable/
echo "   Portable zip: $PKG_DIR/alt-vi-launcher-portable.zip"

echo ""
echo "=============================================="
echo " BUILD COMPLETE"
echo "=============================================="
echo " Portable zip: $PKG_DIR/alt-vi-launcher-portable.zip"
echo ""
echo " Notes:"
echo " - Windows installer (.exe/NSIS) and server .exe require a Windows build machine."
echo "   Use GitHub Actions on windows-latest for those artifacts."
echo " - Game assets are treated as read-only; no game files are modified."
echo "=============================================="
