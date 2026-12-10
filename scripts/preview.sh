#!/usr/bin/env bash
# Serve docs/ at the /autism-family-table/ prefix the built links expect.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8765}"
PREVIEW="${TMPDIR:-/tmp}/autism-family-table-preview"
rm -rf "$PREVIEW"
mkdir -p "$PREVIEW"
ln -s "$ROOT/docs" "$PREVIEW/autism-family-table"
echo "Open http://127.0.0.1:${PORT}/autism-family-table/"
exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$PREVIEW"
