#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt
if command -v npm >/dev/null 2>&1 && [ -d "../frontend" ]; then
  npm --prefix ../frontend install
  npm --prefix ../frontend run build
fi
python manage.py check
python manage.py collectstatic --noinput
