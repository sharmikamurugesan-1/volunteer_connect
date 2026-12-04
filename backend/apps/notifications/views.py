from django.db import transaction
from django.utils import timezone
from rest_framework import generics, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import UserRole
from apps.accounts.permissions import IsApprovedUser, IsZoneLeadOrAbove
from apps.audit.services import record_audit
from apps.realtime.broadcasters import broadcast_announcement_created, broadcast_audit_created
from .models import Announcement, Notification
from .serializers import AnnouncementSerializer, NotificationSerializer


class AnnouncementViewSet(viewsets.ModelViewSet):
    serializer_class = AnnouncementSerializer
    filterset_fields = ["event", "zone", "priority"]
    search_fields = ["title", "body"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated(), IsApprovedUser()]
        return [IsZoneLeadOrAbove()]

    def get_queryset(self):
        return Announcement.objects.select_related("event", "zone", "author").all()

    @transaction.atomic
    def perform_create(self, serializer):
        user = self.request.user
        event = serializer.validated_data["event"]
        zone = serializer.validated_data.get("zone")
        if user.role == UserRole.ZONE_LEAD:
            if not zone or zone.zone_lead_id != user.id:
                raise PermissionDenied("Zone Leads can only post announcements to their assigned zones.")
        elif user.role == UserRole.ORGANIZER and event.organizer_id != user.id:
            raise PermissionDenied("Organizers can only post announcements for events they organize.")

        instance = serializer.save(author=user)
        audit = record_audit(
            actor=user,
            actor_role=user.role,
            action="ANNOUNCEMENT_CREATED",
            target_model="Announcement",
            target_id=str(instance.id),
            old_state=None,
            new_state={"announcement_code": instance.announcement_code, "priority": instance.priority},
            result="SUCCESS",
        )
        transaction.on_commit(lambda: broadcast_announcement_created(instance))
        transaction.on_commit(lambda: broadcast_audit_created(audit))


class NotificationListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = NotificationSerializer
    filterset_fields = ["is_read", "category"]

    def get_queryset(self):
        return Notification.objects.filter(recipient=self.request.user)


class NotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        notif = generics.get_object_or_404(Notification, pk=pk, recipient=request.user)
        notif.is_read = True
        notif.read_at = timezone.now()
        notif.save(update_fields=["is_read", "read_at"])
        return Response(NotificationSerializer(notif).data)
