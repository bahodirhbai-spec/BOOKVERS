#!/usr/bin/env bash
# Publish localhost:8000 to the internet with a temporary HTTPS URL.
set -euo pipefail
CLOUDFLARED="${HOME}/.local/bin/cloudflared"
if [[ ! -x "$CLOUDFLARED" ]]; then
  echo "cloudflared topilmadi. O'rnatish:"
  echo 'curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o ~/.local/bin/cloudflared && chmod +x ~/.local/bin/cloudflared'
  exit 1
fi
exec "$CLOUDFLARED" tunnel --url http://127.0.0.1:8000 --loglevel info
