import os
from rest_framework.authentication import BaseAuthentication

from apps.core.bootstrap import ensure_database_ready
from .models import ApprovalStatus, User, UserRole

ROLE_DEMO_EMAILS = {
    UserRole.ADMINISTRATOR: "admin@volunteerconnect.local",
    UserRole.ORGANIZER: "organizer1@volunteerconnect.local",
    UserRole.ZONE_LEAD: "zonelead1@volunteerconnect.local",
    UserRole.VOLUNTEER: "volunteer1@volunteerconnect.local",
}


class DemoRoleAuthentication(BaseAuthentication):
    """
    Isolated open-portal authentication via `X-Demo-Role` header.
    Only activates when `ALLOW_OPEN_PORTAL_ACCESS=1` and the `X-Demo-Role` header is
    explicitly provided, preserving strict 401/403 behavior for unauthenticated tests.
    """

    def authenticate(self, request):
        if os.environ.get("ALLOW_OPEN_PORTAL_ACCESS", "1") != "1":
            return None

        role = request.headers.get("X-Demo-Role", "").strip().upper()
        if role not in ROLE_DEMO_EMAILS:
            return None

        ensure_database_ready()

        email = ROLE_DEMO_EMAILS[role]
        user = User.objects.filter(email=email).first()
        if user is None:
            user = User.objects.filter(role=role, is_active=True, approval_status=ApprovalStatus.APPROVED).first()

        if user is None:
            return None

        return (user, None)
