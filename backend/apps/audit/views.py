from rest_framework import generics
from apps.accounts.models import UserRole
from apps.accounts.permissions import IsOrganizerOrAdmin
from .models import AuditLog
from .serializers import AuditLogSerializer


class AuditLogListView(generics.ListAPIView):
    """Read-only AuditLog endpoint (ADMIN sees all; ORGANIZER sees own actions)."""

    permission_classes = [IsOrganizerOrAdmin]
    serializer_class = AuditLogSerializer
    filterset_fields = ["action", "target_model", "result", "actor_role"]
    search_fields = ["target_id", "reason", "action"]

    def get_queryset(self):
        user = self.request.user
        if user.role == UserRole.ADMINISTRATOR:
            return AuditLog.objects.select_related("actor").all()
        return AuditLog.objects.select_related("actor").filter(actor=user)
