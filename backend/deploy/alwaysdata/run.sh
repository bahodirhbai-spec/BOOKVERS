#!/bin/sh
# Alwaysdata "User program" turi uchun. $IP va $PORT ni platforma beradi.
# Mahalliy sinovda ular bo'lmasa, :: va 8000 ishlatiladi.
HOST="${IP:-::}"
PORT="${PORT:-8000}"

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
cd "$SCRIPT_DIR/../.." || exit 1

exec ./venv/bin/uvicorn app.main:app \
  --host "$HOST" \
  --port "$PORT" \
  --proxy-headers \
  --forwarded-allow-ips "::1" \
  --workers 1 \
  --no-access-log
