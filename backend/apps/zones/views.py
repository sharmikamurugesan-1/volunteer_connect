from django.db import transaction
from django.db.models import Q
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import UserRole
from apps.accounts.permissions import IsApprovedUser, IsOrganizerOrAdmin, IsZoneLeadOrAbove
from apps.attendance.models import AttendanceStatus
from apps.audit.services import record_audit
from apps.events.models import EventStatus
from apps.scheduling.models import ShiftStatus
from .models import Zone
from .serializers import ZoneSerializer


class ZoneViewSet(viewsets.ModelViewSet):
    serializer_class = ZoneSerializer
    filterset_fields = ["event", "zone_lead"]
    search_fields = ["zone_code", "name", "description"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        if self.action == "zone_map":
            return super().get_permissions()
        if self.action in ("update", "partial_update"):
            return [IsZoneLeadOrAbove()]
        return [IsOrganizerOrAdmin()]

    def get_queryset(self):
        user = self.request.user
        qs = Zone.objects.select_related("event", "zone_lead")
        if not user.is_authenticated or user.role == UserRole.VOLUNTEER:
            return qs.filter(event__status=EventStatus.PUBLISHED)
        if user.role == UserRole.ADMINISTRATOR:
            return qs
        if user.role == UserRole.ORGANIZER:
            return qs.filter(Q(event__organizer=user) | Q(event__status=EventStatus.PUBLISHED)).distinct()
        if user.role == UserRole.ZONE_LEAD:
            return qs.filter(zone_lead=user)
        return qs.filter(event__status=EventStatus.PUBLISHED)

    @transaction.atomic
    def perform_create(self, serializer):
        event = serializer.validated_data["event"]
        user = self.request.user
        if user.role != UserRole.ADMINISTRATOR and event.organizer_id != user.id:
            raise PermissionDenied("You can only create zones for events you organize.")
        instance = serializer.save()
        record_audit(
            actor=user,
            actor_role=user.role,
            action="ZONE_CREATED",
            target_model="Zone",
            target_id=str(instance.id),
            old_state=None,
            new_state={"zone_code": instance.zone_code, "name": instance.name},
            result="SUCCESS",
        )

    @transaction.atomic
    def perform_update(self, serializer):
        instance = serializer.instance
        user = self.request.user
        if user.role == UserRole.ZONE_LEAD:
            if instance.zone_lead_id != user.id:
                raise PermissionDenied("You can only update zones assigned to you.")
            # Zone Leads may only update description, not reassign zone_lead or event
            if set(self.request.data.keys()) - {"description"}:
                raise PermissionDenied("Zone Leads can only update zone description notes.")
        elif user.role == UserRole.ORGANIZER and instance.event.organizer_id != user.id:
            raise PermissionDenied("You can only update zones in events you organize.")

        old_state = {"name": instance.name, "zone_lead_id": str(instance.zone_lead_id) if instance.zone_lead_id else None}
        updated = serializer.save()
        record_audit(
            actor=user,
            actor_role=user.role,
            action="ZONE_UPDATED",
            target_model="Zone",
            target_id=str(updated.id),
            old_state=old_state,
            new_state={"name": updated.name, "zone_lead_id": str(updated.zone_lead_id) if updated.zone_lead_id else None},
            result="SUCCESS",
        )

    @transaction.atomic
    def perform_destroy(self, instance):
        user = self.request.user
        if user.role != UserRole.ADMINISTRATOR and instance.event.organizer_id != user.id:
            raise PermissionDenied("You can only delete zones in events you organize.")
        zone_id = str(instance.id)
        old_state = {"zone_code": instance.zone_code, "name": instance.name}
        instance.delete()
        record_audit(
            actor=user,
            actor_role=user.role,
            action="ZONE_DELETED",
            target_model="Zone",
            target_id=zone_id,
            old_state=old_state,
            new_state=None,
            result="SUCCESS",
        )

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated, IsApprovedUser], url_path="map")
    def zone_map(self, request):
        """Interactive Zone Map payload with staffing, shift status, and attendance counts."""
        event_id = request.query_params.get("event_id")
        qs = self.get_queryset().prefetch_related("shifts", "shifts__signups__attendance")
        if event_id:
            qs = qs.filter(event_id=event_id)

        items = []
        for zone in qs:
            shifts = [s for s in zone.shifts.all() if s.status != ShiftStatus.DRAFT or request.user.role in (UserRole.ADMINISTRATOR, UserRole.ORGANIZER)]
            cap = sum(s.capacity for s in shifts)
            conf = sum(s.confirmed_count for s in shifts)
            checked_in = sum(
                1
                for s in shifts
                for sg in s.signups.all()
                if getattr(sg, "attendance", None) and sg.attendance.status in (AttendanceStatus.CHECKED_IN, AttendanceStatus.COMPLETED)
            )
            items.append(
                {
                    "id": str(zone.id),
                    "zone_code": zone.zone_code,
                    "name": zone.name,
                    "event_id": str(zone.event_id),
                    "event_title": zone.event.title,
                    "zone_lead_name": zone.zone_lead.full_name if zone.zone_lead else None,
                    "shift_count": len(shifts),
                    "capacity": cap,
                    "confirmed_count": conf,
                    "checked_in_count": checked_in,
                    "staffing_pct": round((conf / cap) * 100, 1) if cap > 0 else 0.0,
                }
            )
        return Response({"zones": items})
