from datetime import timedelta
import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole
from apps.attendance.models import Attendance
from apps.audit.models import AuditLog
from apps.events.models import Event, EventStatus
from apps.scheduling.models import Shift, ShiftStatus
from apps.volunteers.models import Volunteer
from apps.zones.models import Zone


@pytest.fixture
def phase02_fixtures(db):
    pwd = "TestPassword!2026"
    org = User.objects.create_user("p2_org", "p2_org@test.local", pwd, full_name="P2 Org", role=UserRole.ORGANIZER)
    zl1 = User.objects.create_user("p2_zl1", "p2_zl1@test.local", pwd, full_name="P2 ZL1", role=UserRole.ZONE_LEAD)
    zl2 = User.objects.create_user("p2_zl2", "p2_zl2@test.local", pwd, full_name="P2 ZL2", role=UserRole.ZONE_LEAD)
    v1_u = User.objects.create_user("p2_v1", "p2_v1@test.local", pwd, full_name="P2 Vol 1", role=UserRole.VOLUNTEER)
    v2_u = User.objects.create_user("p2_v2", "p2_v2@test.local", pwd, full_name="P2 Vol 2", role=UserRole.VOLUNTEER)
    Volunteer.objects.create(user=v1_u)
    Volunteer.objects.create(user=v2_u)

    now = timezone.now().replace(minute=0, second=0, microsecond=0)
    evt = Event.objects.create(
        organizer=org, title="Phase02 Relief Drive", location_name="Central Civic Hall",
        start_at=now + timedelta(days=1), end_at=now + timedelta(days=2), status=EventStatus.PUBLISHED,
    )
    z1 = Zone.objects.create(event=evt, zone_lead=zl1, name="North Gate")
    z2 = Zone.objects.create(event=evt, zone_lead=zl2, name="South Gate")

    s1 = Shift.objects.create(
        event=evt, zone=z1, title="Morning Slot",
        start_at=evt.start_at + timedelta(hours=1), end_at=evt.start_at + timedelta(hours=4),
        capacity=1, status=ShiftStatus.PUBLISHED,
    )
    s2_overlap = Shift.objects.create(
        event=evt, zone=z2, title="Clashing Slot",
        start_at=evt.start_at + timedelta(hours=2), end_at=evt.start_at + timedelta(hours=5),
        capacity=2, status=ShiftStatus.PUBLISHED,
    )
    s3_later = Shift.objects.create(
        event=evt, zone=z2, title="Evening Slot",
        start_at=evt.start_at + timedelta(hours=6), end_at=evt.start_at + timedelta(hours=9),
        capacity=2, status=ShiftStatus.PUBLISHED,
    )
    return locals()


@pytest.mark.django_db
def test_event_server_side_location_and_date_filters(phase02_fixtures):
    client = APIClient()
    res = client.get("/api/v1/events/?location=Civic")
    assert res.status_code == 200
    assert res.json()["count"] == 1

    res_none = client.get("/api/v1/events/?location=NonExistentArena")
    assert res_none.status_code == 200
    assert res_none.json()["count"] == 0


@pytest.mark.django_db
def test_shift_recommendations_exclude_overlaps_and_understaffed(phase02_fixtures):
    c_vol = APIClient()
    c_vol.force_authenticate(user=phase02_fixtures["v1_u"])
    c_vol.post("/api/v1/signups/", {"shift": str(phase02_fixtures["s1"].id)}, format="json")

    rec_res = c_vol.get("/api/v1/shifts/recommendations/")
    assert rec_res.status_code == 200
    rec_codes = [s["shift_code"] for s in rec_res.json()]
    assert phase02_fixtures["s3_later"].shift_code in rec_codes
    assert phase02_fixtures["s2_overlap"].shift_code not in rec_codes

    c_org = APIClient()
    c_org.force_authenticate(user=phase02_fixtures["org"])
    und_res = c_org.get("/api/v1/shifts/understaffed/")
    assert und_res.status_code == 200
    assert len(und_res.json()) >= 2


@pytest.mark.django_db
def test_waitlist_and_shift_swap_workflow(phase02_fixtures):
    s1 = phase02_fixtures["s1"]
    s3 = phase02_fixtures["s3_later"]

    c1 = APIClient()
    c1.force_authenticate(user=phase02_fixtures["v1_u"])
    sgn_res = c1.post("/api/v1/signups/", {"shift": str(s1.id)}, format="json")
    signup_id = sgn_res.json()["id"]

    # Volunteer 2 joins waitlist for full s1
    c2 = APIClient()
    c2.force_authenticate(user=phase02_fixtures["v2_u"])
    wl_res = c2.post("/api/v1/signups/waitlist/", {"shift": str(s1.id)}, format="json")
    assert wl_res.status_code == 201
    wl_id = wl_res.json()["id"]
    assert c2.post(f"/api/v1/signups/waitlist/{wl_id}/cancel/").status_code == 200

    # Volunteer 1 requests swap from s1 -> s3
    swap_res = c1.post("/api/v1/signups/swaps/", {"signup": signup_id, "target_shift": str(s3.id), "reason": "Evening better"}, format="json")
    assert swap_res.status_code == 201
    swap_id = swap_res.json()["id"]

    # Volunteer cannot approve own swap
    assert c1.post(f"/api/v1/signups/swaps/{swap_id}/review/", {"decision": "APPROVE"}, format="json").status_code == 403

    # Organizer approves swap
    c_org = APIClient()
    c_org.force_authenticate(user=phase02_fixtures["org"])
    app_res = c_org.post(f"/api/v1/signups/swaps/{swap_id}/review/", {"decision": "APPROVE"}, format="json")
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "APPROVED"
    s1.refresh_from_db()
    s3.refresh_from_db()
    assert s1.confirmed_count == 0
    assert s3.confirmed_count == 1


@pytest.mark.django_db
def test_qr_attendance_scan_duplicate_prevention_and_engagement(phase02_fixtures):
    s3 = phase02_fixtures["s3_later"]
    c_vol = APIClient()
    c_vol.force_authenticate(user=phase02_fixtures["v1_u"])
    c_vol.post("/api/v1/signups/", {"shift": str(s3.id)}, format="json")

    att = Attendance.objects.get(signup__shift=s3)
    qr_res = c_vol.get(f"/api/v1/attendance/{att.id}/qr/")
    assert qr_res.status_code == 200
    qr_token = qr_res.json()["qr_token"]

    # Zone Lead 1 (wrong zone!) cannot scan Zone 2 QR
    c_zl1 = APIClient()
    c_zl1.force_authenticate(user=phase02_fixtures["zl1"])
    assert c_zl1.post("/api/v1/attendance/qr-scan/", {"qr_token": qr_token, "action": "CHECK_IN"}, format="json").status_code == 403

    # Zone Lead 2 (assigned zone) scans CHECK_IN
    c_zl2 = APIClient()
    c_zl2.force_authenticate(user=phase02_fixtures["zl2"])
    in_res = c_zl2.post("/api/v1/attendance/qr-scan/", {"qr_token": qr_token, "action": "CHECK_IN"}, format="json")
    assert in_res.status_code == 200
    assert in_res.json()["status"] == "CHECKED_IN"

    # Duplicate CHECK_IN scan rejected
    dup_res = c_zl2.post("/api/v1/attendance/qr-scan/", {"qr_token": qr_token, "action": "CHECK_IN"}, format="json")
    assert dup_res.status_code == 409
    assert dup_res.json()["error"]["code"] == "DUPLICATE_SCAN"

    # CHECK_OUT completes shift
    out_res = c_zl2.post("/api/v1/attendance/qr-scan/", {"qr_token": qr_token, "action": "CHECK_OUT"}, format="json")
    assert out_res.status_code == 200
    assert out_res.json()["status"] == "COMPLETED"

    # Volunteer Engagement reflects verified hours & certificate eligibility
    eng_res = c_vol.get("/api/v1/volunteers/me/engagement/")
    assert eng_res.status_code == 200
    assert eng_res.json()["completed_shifts"] == 1
    assert eng_res.json()["verified_hours"] == 3.0
    assert eng_res.json()["certificate"]["eligible"] is True


@pytest.mark.django_db
def test_zone_map_command_center_and_rule_based_copilot(phase02_fixtures):
    c_vol = APIClient()
    c_vol.force_authenticate(user=phase02_fixtures["v1_u"])
    assert c_vol.get("/api/v1/zones/map/").status_code == 200
    assert c_vol.get("/api/v1/analytics/command-center/").status_code == 403
    assert c_vol.post("/api/v1/analytics/copilot/query/", {"query": "understaffed"}, format="json").status_code == 403

    c_org = APIClient()
    c_org.force_authenticate(user=phase02_fixtures["org"])
    cc_res = c_org.get("/api/v1/analytics/command-center/")
    assert cc_res.status_code == 200
    assert "attendance_counts" in cc_res.json()

    cop_res = c_org.post("/api/v1/analytics/copilot/query/", {"query": "Show understaffed shifts"}, format="json")
    assert cop_res.status_code == 200
    assert cop_res.json()["engine"] == "rule-based-v1"
    assert cop_res.json()["suggested_action"]["requires_confirmation"] is True
