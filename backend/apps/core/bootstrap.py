import os
import sys
import threading

from django.core.management import call_command
from django.db import connection

_bootstrap_lock = threading.Lock()
_bootstrapped = False


def ensure_database_ready() -> None:
    """
    Safely ensure migrations and full demo seed data exist when running in
    open-portal mode (e.g. Render free tier where Start Command runs daphne directly).
    Skipped during pytest runs.
    """
    global _bootstrapped
    if _bootstrapped or "pytest" in sys.modules:
        return
    if os.environ.get("ALLOW_OPEN_PORTAL_ACCESS", "1") != "1":
        return

    with _bootstrap_lock:
        if _bootstrapped:
            return
        tables = set(connection.introspection.table_names())
        if "accounts_user" not in tables:
            call_command("migrate", interactive=False, verbosity=0)

        from apps.events.models import Event
        from apps.scheduling.models import Shift

        if Event.objects.count() < 25 or Shift.objects.count() < 75:
            call_command("seed_data", scale="full", verbosity=0)

        _bootstrapped = True
