#!/usr/bin/env bash
# Serve docs/ at the /autism-mafia/ prefix the built links expect.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8765}"
PREVIEW="${TMPDIR:-/tmp}/autism-mafia-preview"
rm -rf "$PREVIEW"
mkdir -p "$PREVIEW"
ln -s "$ROOT/docs" "$PREVIEW/autism-mafia"
echo "Open http://127.0.0.1:${PORT}/autism-mafia/"
exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$PREVIEW"
