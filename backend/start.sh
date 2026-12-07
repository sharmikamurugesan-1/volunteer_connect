#!/usr/bin/env bash
set -o errexit

python manage.py migrate --noinput
if [ "${SEED_DEMO_DATA:-0}" = "1" ] || python -c "import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings'); django.setup(); from apps.events.models import Event; exit(0 if Event.objects.count() < 25 else 1)"; then
  python manage.py seed_data --scale full
fi
exec daphne -b 0.0.0.0 -p "${PORT:-8000}" config.asgi:application
