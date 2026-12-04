from datetime import timedelta
import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import ApprovalStatus, User, UserRole
from apps.events.models import Event, EventStatus
from apps.scheduling.models import Shift, ShiftStatus
from apps.signups.models import Signup, SignupStatus
from apps.volunteers.models import Volunteer
from apps.zones.models import Zone


@pytest.fixture
def security_fixtures(db):
    pwd = "TestPassword!2026"
    admin = User.objects.create_superuser("sec_admin", "sec_admin@test.local", pwd)
    org1 = User.objects.create_user("sec_org1", "sec_org1@test.local", pwd, full_name="Org One", role=UserRole.ORGANIZER)
    org2 = User.objects.create_user("sec_org2", "sec_org2@test.local", pwd, full_name="Org Two", role=UserRole.ORGANIZER)
    zl1 = User.objects.create_user("sec_zl1", "sec_zl1@test.local", pwd, full_name="ZL One", role=UserRole.ZONE_LEAD)
    zl2 = User.objects.create_user("sec_zl2", "sec_zl2@test.local", pwd, full_name="ZL Two", role=UserRole.ZONE_LEAD)
    vol1 = User.objects.create_user("sec_vol1", "sec_vol1@test.local", pwd, full_name="Vol One", role=UserRole.VOLUNTEER)
    vol2 = User.objects.create_user("sec_vol2", "sec_vol2@test.local", pwd, full_name="Vol Two", role=UserRole.VOLUNTEER)
    disabled = User.objects.create_user("sec_dis", "sec_dis@test.local", pwd, full_name="Disabled User", role=UserRole.VOLUNTEER, is_active=False)

    vp1 = Volunteer.objects.create(user=vol1)
    vp2 = Volunteer.objects.create(user=vol2)

    now = timezone.now()
    evt1 = Event.objects.create(organizer=org1, title="Org1 Event", location_name="Hall A", start_at=now + timedelta(days=1), end_at=now + timedelta(days=2), status=EventStatus.PUBLISHED)
    evt2 = Event.objects.create(organizer=org2, title="Org2 Event", location_name="Hall B", start_at=now + timedelta(days=3), end_at=now + timedelta(days=4), status=EventStatus.PUBLISHED)

    z1 = Zone.objects.create(event=evt1, zone_lead=zl1, name="Zone 1")
    z2 = Zone.objects.create(event=evt2, zone_lead=zl2, name="Zone 2")

    s1 = Shift.objects.create(event=evt1, zone=z1, title="Shift 1", start_at=evt1.start_at, end_at=evt1.start_at + timedelta(hours=2), capacity=3, status=ShiftStatus.PUBLISHED)
    sgn2 = Signup.objects.create(shift=s1, volunteer=vp2, status=SignupStatus.CONFIRMED)

    return locals()


@pytest.mark.django_db
def test_unauthenticated_api_rejected(security_fixtures):
    client = APIClient()
    assert client.get("/api/v1/auth/me/").status_code == 403
    assert client.post("/api/v1/events/", {"title": "Hack"}).status_code == 403


@pytest.mark.django_db
def test_invalid_credentials_rejected(security_fixtures):
    client = APIClient()
    res = client.post("/api/v1/auth/login/", {"email": "sec_vol1@test.local", "password": "WrongPassword!"})
    assert res.status_code == 401


@pytest.mark.django_db
def test_disabled_account_rejected(security_fixtures):
    client = APIClient()
    res = client.post("/api/v1/auth/login/", {"email": "sec_dis@test.local", "password": "TestPassword!2026"})
    assert res.status_code == 403


@pytest.mark.django_db
def test_volunteer_cannot_access_admin_api(security_fixtures):
    client = APIClient()
    client.force_authenticate(user=security_fixtures["vol1"])
    assert client.get("/api/v1/auth/users/").status_code == 403
    assert client.get("/api/v1/audit-logs/").status_code == 403


@pytest.mark.django_db
def test_volunteer_cannot_withdraw_another_volunteers_signup(security_fixtures):
    client = APIClient()
    client.force_authenticate(user=security_fixtures["vol1"])
    sgn2 = security_fixtures["sgn2"]
    res = client.post(f"/api/v1/signups/{sgn2.id}/withdraw/")
    assert res.status_code == 403


@pytest.mark.django_db
def test_zone_lead_cannot_update_unrelated_zone(security_fixtures):
    client = APIClient()
    client.force_authenticate(user=security_fixtures["zl1"])
    z2 = security_fixtures["z2"]
    res = client.patch(f"/api/v1/zones/{z2.id}/", {"description": "Tampered"})
    assert res.status_code in (403, 404)


@pytest.mark.django_db
def test_organizer_cannot_modify_unrelated_event(security_fixtures):
    client = APIClient()
    client.force_authenticate(user=security_fixtures["org1"])
    evt2 = security_fixtures["evt2"]
    res = client.patch(f"/api/v1/events/{evt2.id}/", {"title": "Hijacked"})
    assert res.status_code == 403


@pytest.mark.django_db
def test_csrf_rejection_when_enforced(security_fixtures):
    from django.test import Client
    client = Client(enforce_csrf_checks=True)
    # First obtain CSRF cookie, then log in with valid CSRF token
    csrf_res = client.get("/api/v1/auth/csrf/")
    csrf_token = csrf_res.cookies["csrftoken"].value
    login_res = client.post(
        "/api/v1/auth/login/",
        data='{"email": "sec_vol1@test.local", "password": "TestPassword!2026"}',
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert login_res.status_code == 200
    # Now POST without X-CSRFToken while authenticated -> must be rejected with 403
    res = client.post("/api/v1/auth/logout/")
    assert res.status_code == 403


@pytest.mark.django_db
def test_logout_invalidates_session(security_fixtures):
    client = APIClient()
    login_res = client.post("/api/v1/auth/login/", {"email": "sec_vol1@test.local", "password": "TestPassword!2026"})
    assert login_res.status_code == 200
    assert client.get("/api/v1/auth/me/").status_code == 200
    assert client.post("/api/v1/auth/logout/").status_code == 204
    assert client.get("/api/v1/auth/me/").status_code == 403
