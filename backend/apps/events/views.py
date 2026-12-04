from django.db import transaction
from django.db.models import Q
import django_filters
from rest_framework import status, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.models import UserRole
from apps.accounts.permissions import IsOrganizerOrAdmin
from apps.audit.services import record_audit
from apps.signups.models import SignupStatus
from .models import Event, EventStatus
from .serializers import EventSerializer


class EventFilter(django_filters.FilterSet):
    """Server-side filtering for Event location and date ranges."""

    location = django_filters.CharFilter(field_name="location_name", lookup_expr="icontains")
    date_from = django_filters.DateFilter(field_name="start_at", lookup_expr="date__gte")
    date_to = django_filters.DateFilter(field_name="start_at", lookup_expr="date__lte")

    class Meta:
        model = Event
        fields = ["status", "organizer", "location", "date_from", "date_to"]


class EventViewSet(viewsets.ModelViewSet):
    """CRUD for Events with role-scoped visibility and dependency-safe deletion."""

    serializer_class = EventSerializer
    filterset_class = EventFilter
    search_fields = ["event_code", "title", "location_name", "description"]
    ordering_fields = ["start_at", "created_at", "title"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsOrganizerOrAdmin()]

    def get_queryset(self):
        user = self.request.user
        qs = Event.objects.select_related("organizer").prefetch_related("zones", "shifts")
        if not user.is_authenticated or user.role == UserRole.VOLUNTEER:
            return qs.filter(status=EventStatus.PUBLISHED)
        if user.role == UserRole.ADMINISTRATOR:
            return qs
        if user.role == UserRole.ORGANIZER:
            return qs.filter(Q(organizer=user) | Q(status=EventStatus.PUBLISHED)).distinct()
        if user.role == UserRole.ZONE_LEAD:
            return qs.filter(Q(zones__zone_lead=user) | Q(status=EventStatus.PUBLISHED)).distinct()
        return qs.filter(status=EventStatus.PUBLISHED)

    def _check_owner(self, instance: Event):
        user = self.request.user
        if user.role != UserRole.ADMINISTRATOR and instance.organizer_id != user.id:
            raise PermissionDenied("You can only modify events you organize.")

    @transaction.atomic
    def perform_create(self, serializer):
        instance = serializer.save(organizer=self.request.user)
        record_audit(
            actor=self.request.user,
            actor_role=self.request.user.role,
            action="EVENT_CREATED",
            target_model="Event",
            target_id=str(instance.id),
            old_state=None,
            new_state={"event_code": instance.event_code, "title": instance.title, "status": instance.status},
            result="SUCCESS",
        )

    @transaction.atomic
    def perform_update(self, serializer):
        self._check_owner(serializer.instance)
        old_state = {"title": serializer.instance.title, "status": serializer.instance.status}
        instance = serializer.save()
        record_audit(
            actor=self.request.user,
            actor_role=self.request.user.role,
            action="EVENT_UPDATED",
            target_model="Event",
            target_id=str(instance.id),
            old_state=old_state,
            new_state={"title": instance.title, "status": instance.status},
            result="SUCCESS",
        )

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self._check_owner(instance)
        has_confirmed = instance.shifts.filter(signups__status=SignupStatus.CONFIRMED).exists()
        if has_confirmed:
            return Response(
                {
                    "error": {
                        "code": "EVENT_HAS_ACTIVE_SIGNUPS",
                        "message": "Cannot delete an event with confirmed volunteer signups. Cancel the event instead.",
                        "details": {},
                    }
                },
                status=status.HTTP_409_CONFLICT,
            )
        event_id = str(instance.id)
        old_state = {"event_code": instance.event_code, "title": instance.title}
        instance.delete()
        record_audit(
            actor=request.user,
            actor_role=request.user.role,
            action="EVENT_DELETED",
            target_model="Event",
            target_id=event_id,
            old_state=old_state,
            new_state=None,
            result="SUCCESS",
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
