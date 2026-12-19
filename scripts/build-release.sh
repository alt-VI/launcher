#!/usr/bin/env bash
#
# alt-VI Launcher - GitHub Release Builder & Packager
#
# Builds / collects:
#   - alt-vi-launcher.exe            (portable single-file launcher)
#   - alt-vi-setup.exe               (NSIS installer, built with makensis)
#   - alt-vi-server.exe              (Windows x64 dedicated server)
#   - alt-vi-launcher-portable.zip   (portable package)
#
# Then packages the launcher, installer and dedicated server into a single zip
# under release-out/ suitable for uploading to a GitHub Release, and writes a
# matching .sha256 checksum file.
#
# Usage:
#   ./scripts/build-release.sh [--skip-build] [--skip-installer] [--jobs N]
#
# All Cargo builds use every available logical CPU by default (thin LTO,
# codegen-units = CPU count). Override with ALTVI_BUILD_JOBS or --jobs.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Support both layouts:
#   public repo root:  ROOT/Cargo.toml + ROOT/src-tauri   -> SRC = ROOT
#   local workspace:   ROOT/launcher-src/...              -> SRC = ROOT/launcher-src
if [[ -f "$ROOT/Cargo.toml" && -d "$ROOT/src-tauri" ]]; then
  SRC="$ROOT"
else
  SRC="$ROOT/launcher-src"
fi

SKIP_BUILD=0
SKIP_INSTALLER=0
JOBS="${ALTVI_BUILD_JOBS:-$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 4)}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-build) SKIP_BUILD=1; shift ;;
    --skip-installer) SKIP_INSTALLER=1; shift ;;
    --jobs) JOBS="${2:?--jobs requires a value}"; shift 2 ;;
    -h|--help)
      sed -n '1,30p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

source "$HOME/.cargo/env" 2>/dev/null || true

# Make LLVM tools (llvm-ar, lld-link, clang-cl) available for cargo-xwin and
# cross-compiling Clang-based dependencies.
for llvm_bin in /usr/lib/llvm-*/bin /usr/local/opt/llvm/bin; do
  if [[ -d "$llvm_bin" ]]; then
    export PATH="$llvm_bin:$PATH"
  fi
done

# Maximum-resource Cargo settings shared by all builds below.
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

VERSION="$(node -e 'const fs=require("fs");const c=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));console.log(c.version)' "$SRC/src-tauri/tauri.conf.json" 2>/dev/null || echo '0.0.0')"
NAME="alt-vi-launcher-v${VERSION}-windows-x64"
PORTABLE_DIR="$ROOT/build-out-windows/alt-vi-launcher-portable"
PORTABLE_ZIP="$ROOT/build-out-windows/alt-vi-launcher-portable.zip"
NSI="$ROOT/alt-vi-setup.nsi"
[[ -f "$NSI" ]] || NSI="$SRC/alt-vi-setup.nsi"
NSI_DIR="$(dirname "$NSI")"
LAUNCHER_EXE=""
SERVER_EXE=""

echo "=============================================="
echo " alt:VI Launcher Release Build"
echo " Version: $VERSION"
echo " Source:  $SRC"
echo " Jobs:    $JOBS (thin LTO, codegen-units=$JOBS)"
echo "=============================================="

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  command -v node >/dev/null 2>&1 || { echo "ERROR: node not found"; exit 1; }
  command -v pnpm >/dev/null 2>&1 || { echo "ERROR: pnpm not found"; exit 1; }

  echo "[1/5] Building frontend..."
  cd "$SRC"
  if [[ ! -d node_modules ]]; then
    pnpm install --frozen-lockfile --prefer-offline
  fi
  pnpm run build

  echo "[2/5] Building Windows launcher + dedicated server..."
  HOST_OS="$(uname -s 2>/dev/null || echo unknown)"
  if [[ "$HOST_OS" == "Linux" ]]; then
    if [[ "${ALTVI_CROSS_MODE:-xwin}" != "gnu" ]] && command -v cargo-xwin >/dev/null 2>&1; then
      echo "   Cross-compiling launcher with cargo-xwin (MSVC target)..."
      cd "$SRC"
      cargo xwin build -p alt-vi-launcher --release \
        --target x86_64-pc-windows-msvc --features custom-protocol --jobs "$JOBS"
      LAUNCHER_EXE="$SRC/target/x86_64-pc-windows-msvc/release/alt-vi-launcher.exe"

      echo "   Cross-compiling dedicated server (GNU target, mingw-w64)..."
      cd "$SRC"
      cargo build -p vimp-server --release \
        --target x86_64-pc-windows-gnu --jobs "$JOBS"
      SERVER_EXE="$SRC/target/x86_64-pc-windows-gnu/release/vimp-server.exe"
    else
      echo "   Cross-compiling launcher + server (GNU target, mingw-w64)..."
      cd "$SRC"
      rustup target add x86_64-pc-windows-gnu >/dev/null 2>&1 || true
      cargo build -p alt-vi-launcher --release \
        --target x86_64-pc-windows-gnu --features custom-protocol --jobs "$JOBS"
      cargo build -p vimp-server --release \
        --target x86_64-pc-windows-gnu --jobs "$JOBS"
      LAUNCHER_EXE="$SRC/target/x86_64-pc-windows-gnu/release/alt-vi-launcher.exe"
      SERVER_EXE="$SRC/target/x86_64-pc-windows-gnu/release/vimp-server.exe"
    fi
  else
    echo "   Native Windows build (MSVC target)..."
    cd "$SRC"
    cargo build -p alt-vi-launcher --release --features custom-protocol --jobs "$JOBS"
    cargo build -p vimp-server --release --jobs "$JOBS"
    LAUNCHER_EXE="$SRC/target/release/alt-vi-launcher.exe"
    SERVER_EXE="$SRC/target/release/vimp-server.exe"
  fi
else
  echo "[1-2/5] Skipping build (--skip-build); using existing artifacts."
fi

# Locate existing artifacts when skipping a build step or as a fallback.
if [[ -z "$LAUNCHER_EXE" || ! -f "$LAUNCHER_EXE" ]]; then
  for candidate in \
    "$SRC/target/x86_64-pc-windows-msvc/release/alt-vi-launcher.exe" \
    "$SRC/target/x86_64-pc-windows-gnu/release/alt-vi-launcher.exe"; do
    if [[ -f "$candidate" ]]; then LAUNCHER_EXE="$candidate"; break; fi
  done
fi
if [[ -z "$SERVER_EXE" || ! -f "$SERVER_EXE" ]]; then
  for candidate in \
    "$SRC/target/x86_64-pc-windows-gnu/release/vimp-server.exe" \
    "$SRC/target/x86_64-pc-windows-msvc/release/vimp-server.exe" \
    "$SRC/target/release/vimp-server.exe"; do
    if [[ -f "$candidate" ]]; then SERVER_EXE="$candidate"; break; fi
  done
fi
[[ -n "$LAUNCHER_EXE" && -f "$LAUNCHER_EXE" ]] || { echo "ERROR: alt-vi-launcher.exe not found"; exit 1; }
[[ -n "$SERVER_EXE" && -f "$SERVER_EXE" ]] || { echo "ERROR: vimp-server.exe not found"; exit 1; }

echo "[3/5] Staging portable launcher..."
mkdir -p "$(dirname "$PORTABLE_DIR")"
rm -rf "$PORTABLE_DIR"
mkdir -p "$PORTABLE_DIR"
cp -f "$LAUNCHER_EXE" "$PORTABLE_DIR/alt-vi-launcher.exe"
cp -f "$SERVER_EXE" "$PORTABLE_DIR/vimp-server.exe"
if [[ -d "$SRC/dist" ]]; then
  cp -r "$SRC/dist" "$PORTABLE_DIR/dist"
fi
rm -f "$PORTABLE_ZIP"
( cd "$(dirname "$PORTABLE_DIR")" && zip -r -q "$(basename "$PORTABLE_ZIP")" "$(basename "$PORTABLE_DIR")" )
echo "   Portable zip: $PORTABLE_ZIP"

echo "[4/5] Building NSIS setup executable..."
SETUP_EXE="$NSI_DIR/alt-vi-setup.exe"
if [[ "$SKIP_INSTALLER" -eq 0 ]]; then
  if [[ ! -f "$NSI" ]]; then
    echo "ERROR: alt-vi-setup.nsi not found at $NSI" >&2
    exit 1
  fi
  if ! command -v makensis >/dev/null 2>&1; then
    echo "ERROR: makensis not found. Install NSIS 3+ or pass --skip-installer to use an existing alt-vi-setup.exe." >&2
    exit 1
  fi
  ( cd "$NSI_DIR" && makensis alt-vi-setup.nsi >/dev/null )
else
  echo "   Skipping installer build (--skip-installer)."
fi
if [[ ! -f "$SETUP_EXE" ]]; then
  echo "ERROR: alt-vi-setup.exe not found at $SETUP_EXE" >&2
  exit 1
fi

echo "[5/5] Packaging GitHub Release zip..."
RELEASE_DIR="$ROOT/release-out/$NAME"
RELEASE_ZIP="$ROOT/release-out/$NAME.zip"
rm -rf "$RELEASE_DIR"
mkdir -p "$RELEASE_DIR/server"
cp -f "$LAUNCHER_EXE" "$RELEASE_DIR/alt-vi-launcher.exe"
cp -f "$SETUP_EXE" "$RELEASE_DIR/alt-vi-setup.exe"
cp -f "$SERVER_EXE" "$RELEASE_DIR/server/alt-vi-server.exe"
SERVER_CFG="$ROOT/scripts/server.cfg"
[[ -f "$SERVER_CFG" ]] || SERVER_CFG="$SRC/scripts/server.cfg"
if [[ -f "$SERVER_CFG" ]]; then
  cp -f "$SERVER_CFG" "$RELEASE_DIR/server/server.cfg"
else
  cat > "$RELEASE_DIR/server/server.cfg" <<'EOF'
# alt:VI dedicated server configuration
# Start: alt-vi-server.exe --cfg server.cfg
endpoint_add_udp 0.0.0.0:7788
sv_hostname "alt:VI Dedicated Server"
sv_maxclients 32
EOF
fi
for doc in README.md LICENSE README.txt; do
  if [[ -f "$ROOT/$doc" ]]; then
    cp -f "$ROOT/$doc" "$RELEASE_DIR/$doc"
  elif [[ -f "$SRC/$doc" ]]; then
    cp -f "$SRC/$doc" "$RELEASE_DIR/$doc"
  fi
done
rm -f "$RELEASE_ZIP" "$RELEASE_ZIP.sha256"
( cd "$(dirname "$RELEASE_DIR")" && zip -r -q "$(basename "$RELEASE_ZIP")" "$(basename "$RELEASE_DIR")" )
( cd "$(dirname "$RELEASE_ZIP")" && sha256sum "$(basename "$RELEASE_ZIP")" > "$(basename "$RELEASE_ZIP").sha256" )

echo ""
echo "=============================================="
echo " RELEASE PACKAGE READY"
echo "=============================================="
echo " Release zip: $RELEASE_ZIP"
echo " SHA256:      $(cut -d' ' -f1 "$RELEASE_ZIP.sha256")"
echo " Contents:"
( cd "$RELEASE_DIR" && find . -type f | sort | sed 's#^\./#   #' )
echo "=============================================="
