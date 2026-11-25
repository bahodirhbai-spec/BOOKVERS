#!/usr/bin/env bash
# Publish localhost:8000 to the internet with a temporary HTTPS URL.
# The generated URL is written to backend/.tunnel-url so test.py can use it.
set -euo pipefail
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
CLOUDFLARED="${HOME}/.local/bin/cloudflared"
URL_FILE="$ROOT/.tunnel-url"
if [[ ! -x "$CLOUDFLARED" ]]; then
  echo "cloudflared topilmadi. O'rnatish:"
  echo 'curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o ~/.local/bin/cloudflared && chmod +x ~/.local/bin/cloudflared'
  exit 1
fi

LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT

"$CLOUDFLARED" tunnel --url http://127.0.0.1:8000 --loglevel info 2>&1 | tee "$LOG" &
TUNNEL_PID=$!

for _ in $(seq 1 60); do
  URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | head -n 1 || true)"
  if [[ -n "$URL" ]]; then
    printf '%s\n' "$URL" > "$URL_FILE"
    echo "Zaxira link: $URL"
    break
  fi
  sleep 1
done

wait "$TUNNEL_PID"
