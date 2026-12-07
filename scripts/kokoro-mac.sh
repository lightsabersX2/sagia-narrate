#!/usr/bin/env bash
# Runs a local Kokoro-82M server with mlx-audio on a Mac with Apple Silicon.
# Uses a running Kokoro server or a shared `kokoro` command when there is one. Otherwise the
# first run creates .venv-kokoro in this folder and downloads the model (about 330 MB).
# Set KOKORO_MODEL="mlx-community/Kokoro-82M-bf16" in .env when you use this server.
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${KOKORO_PORT:-8880}"

# Reuse a Kokoro server that already runs, or a shared `kokoro` command, before installing a private copy.
if curl -fsS -m 2 "http://127.0.0.1:${PORT}/v1/models" >/dev/null 2>&1; then
  echo "A Kokoro server already answers on port ${PORT}. Sagia Narrate can use it as it is."
  exit 0
fi
SHARED="$(command -v kokoro || true)"
[[ -z "$SHARED" && -x "$HOME/.agents/bin/kokoro" ]] && SHARED="$HOME/.agents/bin/kokoro"
if [[ -n "$SHARED" ]]; then
  exec "$SHARED" serve --port "$PORT"
fi

if [[ "$(uname -s)" != "Darwin" || "$(uname -m)" != "arm64" ]]; then
  echo "mlx-audio needs a Mac with Apple Silicon. Use 'docker compose up' instead." >&2
  exit 1
fi

PYTHON="${PYTHON:-python3}"
if ! "$PYTHON" -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
  echo "mlx-audio needs Python 3.10 or newer. Install one (for example 'brew install python@3.12')" >&2
  echo "and run: PYTHON=python3.12 npm run kokoro" >&2
  exit 1
fi
if [[ ! -x .venv-kokoro/bin/python ]]; then
  "$PYTHON" -m venv .venv-kokoro
  .venv-kokoro/bin/pip install --quiet \
    "mlx-audio[server]==0.6.8" \
    "misaki[en]==0.9.4" \
    "en_core_web_sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"
fi

exec .venv-kokoro/bin/python -m mlx_audio.server --host 127.0.0.1 --port "$PORT"
