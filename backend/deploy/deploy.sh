#!/usr/bin/env bash
# Fresh Ubuntu/Debian VPS uchun BOOKVERSE o'rnatish.
# Ishlatish:
#   TAILSCALE_AUTH_KEY="tskey-..." ./deploy/deploy.sh /path/to/BOOKVERSE
set -euo pipefail

SRC="${1:-/home/bahodirjon/BOOKVERSE}"
AUTHKEY="${TAILSCALE_AUTH_KEY:-}"

if [ "$EUID" -ne 0 ]; then
  echo "Xato: skript root huquqi bilan ishga tushirilishi kerak (sudo)." >&2
  exit 1
fi
if [ -z "$AUTHKEY" ]; then
  echo "Xato: TAILSCALE_AUTH_KEY muhit o'zgaruvchisini bering." >&2
  exit 1
fi
if [ ! -f "$SRC/backend/.env" ]; then
  echo "Xato: $SRC/backend/.env topilmadi." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y python3 python3-venv python3-pip rsync curl ca-certificates

id bookverse >/dev/null 2>&1 || useradd -r -m -d /home/bookverse -s /usr/sbin/nologin bookverse

mkdir -p /opt/bookverse
rsync -a \
  --exclude 'backend/venv/' \
  --exclude 'backups/' \
  --exclude '.git/' \
  --exclude '__pycache__/' \
  --exclude '*.pyc' \
  "$SRC/" /opt/bookverse/

install -m 600 "$SRC/backend/.env" /opt/bookverse/backend/.env

python3 -m venv /opt/bookverse/backend/venv
/opt/bookverse/backend/venv/bin/pip install --upgrade pip
/opt/bookverse/backend/venv/bin/pip install -r /opt/bookverse/backend/requirements.txt

chown -R bookverse:bookverse /opt/bookverse

install -m 644 /opt/bookverse/backend/deploy/bookverse.service \
  /etc/systemd/system/bookverse.service
systemctl daemon-reload
systemctl enable --now bookverse.service

if ! command -v tailscale >/dev/null 2>&1; then
  curl -fsSL https://tailscale.com/install.sh | sh
fi
systemctl enable --now tailscaled
tailscale up --authkey="$AUTHKEY" --hostname=bookverse || true

tailscale funnel --bg 8000

DNS_NAME="$(tailscale status --json | python3 -c \
  'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))')"

sed -i "s|^BASE_URL=.*|BASE_URL=https://${DNS_NAME}|" /opt/bookverse/backend/.env
chown bookverse:bookverse /opt/bookverse/backend/.env
systemctl restart bookverse.service
sleep 3

curl -fsS "https://${DNS_NAME}/health" >/dev/null
echo "TAYYOR: https://${DNS_NAME}"
echo "Tekshirish: cd /opt/bookverse/backend && ./venv/bin/python test.py https://${DNS_NAME} https://${DNS_NAME}"
