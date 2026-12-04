from datetime import timedelta
import pytest
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole
from apps.audit.models import AuditLog
from apps.events.models import Event, EventStatus
from apps.scheduling.models import Shift
from apps.volunteers.models import Volunteer
from apps.zones.models import Zone


@pytest.mark.django_db
def test_seed_data_command_creates_all_entities():
    call_command("seed_data")
    assert User.objects.filter(role=UserRole.ADMINISTRATOR).count() >= 1
    assert User.objects.filter(role=UserRole.ORGANIZER).count() >= 2
    assert User.objects.filter(role=UserRole.ZONE_LEAD).count() >= 2
    assert Volunteer.objects.count() >= 4
    assert Event.objects.count() >= 3
    assert Zone.objects.count() >= 4
    assert Shift.objects.count() >= 6
    assert AuditLog.objects.count() >= 1


@pytest.mark.django_db
def test_audit_log_is_immutable():
    log = AuditLog.objects.create(
        actor=None,
        actor_role="SYSTEM",
        action="TEST_ACTION",
        target_model="Event",
        target_id="EVT-0001",
        result="SUCCESS",
    )
    with pytest.raises(PermissionError):
        log.result = "TAMPERED"
        log.save()
    with pytest.raises(PermissionError):
        log.delete()


@pytest.mark.django_db
def test_organizer_event_and_shift_crud():
    org = User.objects.create_user("crud_org", "crud_org@test.local", "TestPassword!2026", full_name="CRUD Org", role=UserRole.ORGANIZER)
    client = APIClient()
    client.force_authenticate(user=org)

    now = timezone.now()
    evt_res = client.post(
        "/api/v1/events/",
        {
            "title": "CRUD Test Event",
            "description": "Testing CRUD",
            "location_name": "Main Hall",
            "start_at": (now + timedelta(days=1)).isoformat(),
            "end_at": (now + timedelta(days=2)).isoformat(),
            "status": EventStatus.PUBLISHED,
        },
        format="json",
    )
    assert evt_res.status_code == 201
    event_id = evt_res.json()["id"]

    zone_res = client.post("/api/v1/zones/", {"event": event_id, "name": "Gate A"}, format="json")
    assert zone_res.status_code == 201
    zone_id = zone_res.json()["id"]

    shift_res = client.post(
        "/api/v1/shifts/",
        {
            "event": event_id,
            "zone": zone_id,
            "title": "Morning Gate",
            "start_at": (now + timedelta(days=1, hours=1)).isoformat(),
            "end_at": (now + timedelta(days=1, hours=4)).isoformat(),
            "capacity": 5,
            "status": "PUBLISHED",
        },
        format="json",
    )
    assert shift_res.status_code == 201
    assert shift_res.json()["vacancies"] == 5
