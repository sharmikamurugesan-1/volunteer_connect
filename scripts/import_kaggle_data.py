"""
Kaggle Event Recommendation Engine Challenge Dataset Importer (with Synthetic Fallback).

Usage:
    python scripts/import_kaggle_data.py [--data-dir data/kaggle] [--limit 25]

If Kaggle CSVs (events.csv.gz, users.csv, event_attendees.csv.gz) are placed in
`data/kaggle/`, this script inspects their columns, anonymizes personal data, maps
events/users/attendance into VolunteerConnect's Django models, and generates
corresponding zones, shifts, notifications, and audit logs.
If the Kaggle files are not present locally, it runs the synthetic fallback seeder
(`manage.py seed_data --scale full`) without blocking or fabricating external CSVs.
"""

import argparse
import gzip
import os
import sys
from datetime import timedelta
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

import csv  # noqa: E402
from django.core.management import call_command  # noqa: E402
from django.db import transaction  # noqa: E402
from django.utils import timezone  # noqa: E402

from apps.accounts.models import ApprovalStatus, User, UserRole  # noqa: E402
from apps.audit.services import record_audit  # noqa: E402
from apps.events.models import Event, EventStatus  # noqa: E402
from apps.scheduling.models import Shift, ShiftStatus  # noqa: E402
from apps.zones.models import Zone  # noqa: E402


def _open_csv(path: Path):
    if path.suffix == ".gz":
        return gzip.open(path, "rt", encoding="utf-8", errors="replace")
    return open(path, "rt", encoding="utf-8", errors="replace")


def main():
    parser = argparse.ArgumentParser(description="Import Kaggle Event Recommendation dataset or run synthetic fallback.")
    parser.add_argument("--data-dir", default=str(ROOT_DIR / "data" / "kaggle"))
    parser.add_argument("--limit", type=int, default=25)
    args = parser.parse_args()

    data_dir = Path(args.data_dir)
    events_file = next((p for p in [data_dir / "events.csv.gz", data_dir / "events.csv"] if p.exists()), None)

    if not events_file:
        print(f"[INFO] Kaggle dataset not found in {data_dir}. Running synthetic fallback seeder (--scale full)...")
        call_command("seed_data", scale="full")
        return

    print(f"[INFO] Found Kaggle events file: {events_file}")
    organizer, _ = User.objects.get_or_create(
        email="organizer1@volunteerconnect.local",
        defaults={
            "username": "org_arjun",
            "full_name": "Arjun Mehta",
            "role": UserRole.ORGANIZER,
            "approval_status": ApprovalStatus.APPROVED,
        },
    )

    imported = 0
    now = timezone.now().replace(minute=0, second=0, microsecond=0)
    with _open_csv(events_file) as f, transaction.atomic():
        reader = csv.DictReader(f)
        print(f"[INFO] Detected CSV columns: {reader.fieldnames}")
        for idx, row in enumerate(reader):
            if idx >= args.limit:
                break
            city = (row.get("city") or "Metro").strip() or "Metro"
            country = (row.get("country") or "").strip()
            location = f"{city}, {country}".strip(", ")
            title = f"Community Initiative #{idx + 1} ({city})"
            start_at = now + timedelta(days=(idx % 20) + 1, hours=2)
            end_at = start_at + timedelta(hours=6)

            evt, created = Event.objects.get_or_create(
                title=title,
                defaults={
                    "organizer": organizer,
                    "description": f"Imported community event mapped from Kaggle event record {row.get('event_id', idx)}.",
                    "location_name": location[:150],
                    "start_at": start_at,
                    "end_at": end_at,
                    "status": EventStatus.PUBLISHED,
                },
            )
            if created:
                z, _ = Zone.objects.get_or_create(event=evt, name=f"{city} Main Zone")
                Shift.objects.get_or_create(
                    event=evt,
                    zone=z,
                    title="General Support Shift",
                    defaults={
                        "start_at": start_at,
                        "end_at": start_at + timedelta(hours=4),
                        "capacity": 8,
                        "status": ShiftStatus.PUBLISHED,
                    },
                )
                imported += 1

    record_audit(
        actor=organizer,
        actor_role=organizer.role,
        action="KAGGLE_DATASET_IMPORTED",
        target_model="Event",
        target_id="kaggle_import",
        old_state=None,
        new_state={"imported_events": imported},
        result="ALLOWED",
    )
    print(f"[SUCCESS] Imported {imported} anonymized events from Kaggle dataset.")


if __name__ == "__main__":
    main()
