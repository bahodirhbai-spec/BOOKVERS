#!/usr/bin/env bash
# Loyihani Alwaysdata hisobiga SSH orqali yuklash.
# Ishlatish (shu kompyuterda):
#   ./deploy/alwaysdata/upload.sh ummat_xazinasi
set -euo pipefail

ACCOUNT="${1:-ummat_xazinasi}"
SSH_HOST="ssh-${ACCOUNT}.alwaysdata.net"
REMOTE_DIR="www/bookverse"
LOCAL_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
TMP_ENV="$(mktemp)"

trap 'rm -f "$TMP_ENV"' EXIT

sed "s|__ACCOUNT__|${ACCOUNT}|g" \
  "$LOCAL_ROOT/backend/.env.alwaysdata" > "$TMP_ENV"

echo "Alwaysdata: ${ACCOUNT}@${SSH_HOST} → ~/${REMOTE_DIR}"

ssh -o StrictHostKeyChecking=accept-new "${ACCOUNT}@${SSH_HOST}" \
  "mkdir -p ~/${REMOTE_DIR}"

rsync -av \
  --exclude 'backend/venv/' \
  --exclude 'backups/' \
  --exclude '.git/' \
  --exclude '__pycache__/' \
  --exclude '*.pyc' \
  "$LOCAL_ROOT/" "${ACCOUNT}@${SSH_HOST}:~/${REMOTE_DIR}/"

scp "$TMP_ENV" "${ACCOUNT}@${SSH_HOST}:~/${REMOTE_DIR}/backend/.env"

ssh "${ACCOUNT}@${SSH_HOST}" bash -s <<REMOTE
  set -e
  cd ~/${REMOTE_DIR}/backend
  chmod 600 .env
  chmod +x deploy/alwaysdata/run.sh
  if [ ! -x venv/bin/python ]; then
    python -m venv venv
  fi
  ./venv/bin/pip install --upgrade pip
  ./venv/bin/pip install -r requirements.txt
  ./venv/bin/python -c 'import app.main; print("app OK")'
REMOTE

echo "Tayyor. Keyin Alwaysdata panelida Web > Sites da User program turini sozlang."
echo "Link: https://${ACCOUNT}.alwaysdata.net"
