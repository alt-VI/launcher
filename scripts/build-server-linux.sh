#!/usr/bin/env bash
# Builds the alt:VI dedicated server (native Linux x86_64) from launcher-src/vimp/vimp-core.
# Run on Linux with Rust stable and a C compiler (cc) installed:
#   ./scripts/build-server-linux.sh
# Output: dist-linux/alt-vi-server  (+ server.cfg)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -f "$ROOT/Cargo.toml" && -d "$ROOT/vimp/vimp-core" ]]; then
  SRC="$ROOT"
else
  SRC="$ROOT/launcher-src"
fi
VIMP_DIR="$SRC/vimp/vimp-core"
OUT="$ROOT/dist-linux"
LOG_DIR="$ROOT/logs"
JOBS="${ALTVI_BUILD_JOBS:-$(nproc 2>/dev/null || echo 4)}"
source "$HOME/.cargo/env" 2>/dev/null || true
export CARGO_BUILD_JOBS="$JOBS"
export CARGO_PROFILE_RELEASE_CODEGEN_UNITS="$JOBS"
export CARGO_PROFILE_RELEASE_LTO="${ALTVI_RELEASE_LTO:-thin}"
mkdir -p "$OUT" "$LOG_DIR"
LOG="$LOG_DIR/linux-server-build-$(date +%Y%m%d-%H%M%S).log"

echo "== Building alt:VI dedicated server for Linux (x86_64) =="
cd "$VIMP_DIR"
cargo build -p vimp-server --release --jobs "$JOBS" 2>&1 | tee "$LOG"
cp -f target/release/vimp-server "$OUT/alt-vi-server"
chmod +x "$OUT/alt-vi-server"
cp -f "${BASH_SOURCE[0]%/*}/server.cfg" "$OUT/server.cfg" 2>/dev/null || true
mkdir -p "$OUT/server"
cp -f "$OUT/alt-vi-server" "$OUT/server/alt-vi-server"
cp -f "$OUT/server.cfg" "$OUT/server/server.cfg" 2>/dev/null || true
sha256sum "$OUT/alt-vi-server" | tee -a "$LOG"
file "$OUT/alt-vi-server" 2>/dev/null | tee -a "$LOG" || true
echo "Built: $OUT/alt-vi-server (log: $LOG)"
