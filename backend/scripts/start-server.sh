#!/usr/bin/env bash
# Start BOOKVERSE API + frontend on localhost:8000
set -euo pipefail
cd "$(dirname "$0")/.."
exec ./venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
