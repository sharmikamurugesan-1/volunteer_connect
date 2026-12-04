from datetime import timedelta
import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import ApprovalStatus, User, UserRole
from apps.audit.models import AuditLog
from apps.events.models import Event, EventStatus
from apps.notifications.models import Notification
from apps.scheduling.models import Shift, ShiftStatus
from apps.signups.models import Signup, SignupStatus
from apps.volunteers.models import Volunteer
from apps.zones.models import Zone


@pytest.fixture
def scheduling_fixtures(db):
    pwd = "TestPassword!2026"
    org = User.objects.create_user("sch_org", "sch_org@test.local", pwd, full_name="Org", role=UserRole.ORGANIZER)
    zl = User.objects.create_user("sch_zl", "sch_zl@test.local", pwd, full_name="Zone Lead", role=UserRole.ZONE_LEAD)
    v1_u = User.objects.create_user("sch_v1", "sch_v1@test.local", pwd, full_name="Vol 1", role=UserRole.VOLUNTEER)
    v2_u = User.objects.create_user("sch_v2", "sch_v2@test.local", pwd, full_name="Vol 2", role=UserRole.VOLUNTEER)
    pending_u = User.objects.create_user(
        "sch_pend", "sch_pend@test.local", pwd, full_name="Pending", role=UserRole.VOLUNTEER, approval_status=ApprovalStatus.PENDING
    )
    Volunteer.objects.create(user=v1_u)
    Volunteer.objects.create(user=v2_u)

    now = timezone.now().replace(minute=0, second=0, microsecond=0)
    evt = Event.objects.create(
        organizer=org,
        title="Scheduling Test Event",
        location_name="Civic Center",
        start_at=now + timedelta(days=1),
        end_at=now + timedelta(days=2),
        status=EventStatus.PUBLISHED,
    )
    zone = Zone.objects.create(event=evt, zone_lead=zl, name="Main Desk")
    shift1 = Shift.objects.create(
        event=evt,
        zone=zone,
        title="Morning Slot",
        start_at=evt.start_at + timedelta(hours=1),
        end_at=evt.start_at + timedelta(hours=4),
        capacity=1,
        status=ShiftStatus.PUBLISHED,
    )
    shift_overlap = Shift.objects.create(
        event=evt,
        zone=zone,
        title="Overlapping Slot",
        start_at=evt.start_at + timedelta(hours=2),
        end_at=evt.start_at + timedelta(hours=5),
        capacity=3,
        status=ShiftStatus.PUBLISHED,
    )
    shift_draft = Shift.objects.create(
        event=evt,
        zone=zone,
        title="Draft Slot",
        start_at=evt.start_at + timedelta(hours=6),
        end_at=evt.start_at + timedelta(hours=8),
        capacity=3,
        status=ShiftStatus.DRAFT,
    )
    return locals()


@pytest.mark.django_db
def test_successful_signup_and_idempotent_replay(scheduling_fixtures):
    client = APIClient()
    client.force_authenticate(user=scheduling_fixtures["v1_u"])
    s1 = scheduling_fixtures["shift1"]

    res1 = client.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json", HTTP_IDEMPOTENCY_KEY="idem-key-1")
    assert res1.status_code == 201
    assert Signup.objects.filter(shift=s1, status=SignupStatus.CONFIRMED).count() == 1

    # Replay with same Idempotency-Key must return 201 without creating duplicate
    res2 = client.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json", HTTP_IDEMPOTENCY_KEY="idem-key-1")
    assert res2.status_code == 201
    assert res2.json()["id"] == res1.json()["id"]
    assert Signup.objects.filter(shift=s1, status=SignupStatus.CONFIRMED).count() == 1


@pytest.mark.django_db
def test_duplicate_signup_rejected(scheduling_fixtures):
    client = APIClient()
    client.force_authenticate(user=scheduling_fixtures["v1_u"])
    s1 = scheduling_fixtures["shift1"]

    assert client.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json").status_code == 201
    res_dup = client.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json")
    assert res_dup.status_code == 409
    assert res_dup.json()["error"]["code"] == "DUPLICATE_SIGNUP"


@pytest.mark.django_db
def test_overlapping_shift_rejected_and_audited(scheduling_fixtures):
    client = APIClient()
    client.force_authenticate(user=scheduling_fixtures["v1_u"])
    s1 = scheduling_fixtures["shift1"]
    s_ov = scheduling_fixtures["shift_overlap"]

    assert client.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json").status_code == 201
    res_ov = client.post("/api/v1/signups/", {"shift": str(s_ov.id)}, format="json")
    assert res_ov.status_code == 409
    assert res_ov.json()["error"]["code"] == "OVERLAPPING_SHIFT"
    assert AuditLog.objects.filter(result="REJECTED_OVERLAP").exists()


@pytest.mark.django_db
def test_full_shift_rejected(scheduling_fixtures):
    s1 = scheduling_fixtures["shift1"]  # capacity=1
    c1 = APIClient()
    c1.force_authenticate(user=scheduling_fixtures["v1_u"])
    assert c1.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json").status_code == 201

    c2 = APIClient()
    c2.force_authenticate(user=scheduling_fixtures["v2_u"])
    res_full = c2.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json")
    assert res_full.status_code == 409
    assert res_full.json()["error"]["code"] == "SHIFT_FULL"


@pytest.mark.django_db
def test_withdrawal_restores_vacancy(scheduling_fixtures):
    s1 = scheduling_fixtures["shift1"]
    c1 = APIClient()
    c1.force_authenticate(user=scheduling_fixtures["v1_u"])
    res = c1.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json")
    signup_id = res.json()["id"]

    w_res = c1.post(f"/api/v1/signups/{signup_id}/withdraw/")
    assert w_res.status_code == 200
    assert w_res.json()["status"] == "WITHDRAWN"
    s1.refresh_from_db()
    assert s1.confirmed_count == 0
    assert s1.vacancies == 1


@pytest.mark.django_db
def test_cp5_capacity_reduction_preserves_signups_and_notifies(scheduling_fixtures):
    s_ov = scheduling_fixtures["shift_overlap"]  # capacity=3
    c1 = APIClient()
    c1.force_authenticate(user=scheduling_fixtures["v1_u"])
    c2 = APIClient()
    c2.force_authenticate(user=scheduling_fixtures["v2_u"])
    assert c1.post("/api/v1/signups/", {"shift": str(s_ov.id)}, format="json").status_code == 201
    assert c2.post("/api/v1/signups/", {"shift": str(s_ov.id)}, format="json").status_code == 201

    org_client = APIClient()
    org_client.force_authenticate(user=scheduling_fixtures["org"])
    patch_res = org_client.patch(f"/api/v1/shifts/{s_ov.id}/", {"capacity": 1}, format="json")
    assert patch_res.status_code == 200
    assert patch_res.json()["is_over_capacity"] is True
    assert patch_res.json()["vacancies"] == 0
    # Existing 2 confirmed signups preserved
    assert Signup.objects.filter(shift=s_ov, status=SignupStatus.CONFIRMED).count() == 2
    assert AuditLog.objects.filter(action="SHIFT_CAPACITY_REDUCED").exists()
    assert Notification.objects.filter(recipient=scheduling_fixtures["v1_u"]).exists()


@pytest.mark.django_db
def test_draft_shift_and_unapproved_user_rejected(scheduling_fixtures):
    c_pend = APIClient()
    c_pend.force_authenticate(user=scheduling_fixtures["pending_u"])
    res_pend = c_pend.post("/api/v1/signups/", {"shift": str(scheduling_fixtures["shift1"].id)}, format="json")
    assert res_pend.status_code == 403

    c1 = APIClient()
    c1.force_authenticate(user=scheduling_fixtures["v1_u"])
    res_draft = c1.post("/api/v1/signups/", {"shift": str(scheduling_fixtures["shift_draft"].id)}, format="json")
    assert res_draft.status_code == 409
    assert res_draft.json()["error"]["code"] == "INVALID_SHIFT_STATE"


@pytest.mark.django_db
def test_conflict_check_endpoint(scheduling_fixtures):
    c1 = APIClient()
    c1.force_authenticate(user=scheduling_fixtures["v1_u"])
    c1.post("/api/v1/signups/", {"shift": str(scheduling_fixtures["shift1"].id)}, format="json")
    res = c1.get(f"/api/v1/signups/check-conflict/{scheduling_fixtures['shift_overlap'].id}/")
    assert res.status_code == 200
    assert res.json()["has_overlap"] is True
    assert res.json()["can_signup"] is False
