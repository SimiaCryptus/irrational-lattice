#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SITES_ROOT="$(cd "$DIR/../../../../.." && pwd)"
HF_CLI="$SITES_ROOT/Games/.agents/skills/hyperframes/scripts/plugin-cli.mjs"

run_hf() {
  if [[ -n "${HF_BIN:-}" && -x "${HF_BIN}" ]]; then
    "$HF_BIN" "$@"
    return
  fi
  if command -v hyperframes >/dev/null 2>&1; then
    hyperframes "$@"
    return
  fi
  local cached
  cached="$(ls -1 "$HOME"/.npm/_npx/*/node_modules/.bin/hyperframes 2>/dev/null | head -n 1 || true)"
  if [[ -n "$cached" && -x "$cached" ]]; then
    "$cached" "$@"
    return
  fi
  if [[ -f "$HF_CLI" ]]; then
    node "$HF_CLI" "$@"
    return
  fi
  echo "[main-video] ERROR: Could not locate hyperframes CLI." >&2
  exit 1
}

cd "$DIR"
node build-composition.mjs
run_hf check --json
OUT_PATH="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("trailer.config.json","utf8")).outputPath || "../demo.mp4")')"
run_hf render --output "$OUT_PATH"
echo "[main-video] Rendered $OUT_PATH"
