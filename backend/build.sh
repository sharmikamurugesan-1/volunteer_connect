#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt
python manage.py check
python manage.py collectstatic --noinput
python manage.py migrate --noinput

if [ "${SEED_DEMO_DATA:-0}" = "1" ]; then
  python manage.py seed_data --scale full
fi
