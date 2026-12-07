#!/usr/bin/env bash
set -o errexit

python manage.py migrate --noinput
if [ "${SEED_DEMO_DATA:-0}" = "1" ]; then
  python manage.py seed_data --scale full
fi
exec daphne -b 0.0.0.0 -p "${PORT:-8000}" config.asgi:application
