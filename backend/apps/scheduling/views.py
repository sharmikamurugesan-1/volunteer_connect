from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.models import ApprovalStatus, UserRole
from apps.accounts.permissions import IsOrganizerOrAdmin, IsVolunteer, IsZoneLeadOrAbove
from apps.audit.services import record_audit
from apps.realtime.broadcasters import broadcast_shift_updated
from apps.signups.models import Signup, SignupStatus
from apps.signups.services import SchedulingError
from apps.volunteers.models import Volunteer
from apps.volunteers.serializers import VolunteerSerializer
from .models import Shift, ShiftStatus
from .serializers import ShiftSerializer
from .services import update_shift_safely


class ShiftViewSet(viewsets.ModelViewSet):
    """CRUD for Shifts with basic Phase 05 validation and role-scoped access."""

    serializer_class = ShiftSerializer
    filterset_fields = ["event", "zone", "status"]
    search_fields = ["shift_code", "title", "zone__name", "event__title"]
    ordering_fields = ["start_at", "capacity", "created_at"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        if self.action in ("recommendations", "understaffed", "suggested_volunteers"):
            return super().get_permissions()
        return [IsOrganizerOrAdmin()]

    def get_queryset(self):
        user = self.request.user
        qs = Shift.objects.select_related("event", "zone")
        available_only = self.request.query_params.get("available_only")
        if available_only and available_only.lower() in ("1", "true", "yes"):
            qs = qs.filter(confirmed_count__lt=F("capacity"))

        if not user.is_authenticated or user.role == UserRole.VOLUNTEER:
            return qs.filter(status=ShiftStatus.PUBLISHED)
        if user.role == UserRole.ADMINISTRATOR:
            return qs
        if user.role == UserRole.ORGANIZER:
            return qs.filter(Q(event__organizer=user) | Q(status=ShiftStatus.PUBLISHED)).distinct()
        if user.role == UserRole.ZONE_LEAD:
            return qs.filter(Q(zone__zone_lead=user) | Q(status=ShiftStatus.PUBLISHED)).distinct()
        return qs.filter(status=ShiftStatus.PUBLISHED)

    def _check_owner(self, event):
        user = self.request.user
        if user.role != UserRole.ADMINISTRATOR and event.organizer_id != user.id:
            raise PermissionDenied("You can only manage shifts for events you organize.")

    @transaction.atomic
    def perform_create(self, serializer):
        self._check_owner(serializer.validated_data["event"])
        instance = serializer.save()
        record_audit(
            actor=self.request.user,
            actor_role=self.request.user.role,
            action="SHIFT_CREATED",
            target_model="Shift",
            target_id=str(instance.id),
            old_state=None,
            new_state={"shift_code": instance.shift_code, "capacity": instance.capacity, "status": instance.status},
            result="SUCCESS",
        )
        transaction.on_commit(lambda: broadcast_shift_updated(instance))

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        self._check_owner(instance.event)
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        try:
            updated = update_shift_safely(
                user=request.user,
                shift=instance,
                validated_data=serializer.validated_data,
            )
        except SchedulingError as exc:
            return Response(
                {"error": {"code": exc.code, "message": exc.message, "details": exc.details}},
                status=exc.status_code,
            )
        return Response(self.get_serializer(updated).data)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self._check_owner(instance.event)
        if instance.signups.filter(status=SignupStatus.CONFIRMED).exists():
            return Response(
                {
                    "error": {
                        "code": "SHIFT_HAS_ACTIVE_SIGNUPS",
                        "message": "Cannot delete a shift with confirmed volunteers. Cancel the shift instead.",
                        "details": {},
                    }
                },
                status=status.HTTP_409_CONFLICT,
            )
        shift_id = str(instance.id)
        old_state = {"shift_code": instance.shift_code, "title": instance.title}
        instance.delete()
        record_audit(
            actor=request.user,
            actor_role=request.user.role,
            action="SHIFT_DELETED",
            target_model="Shift",
            target_id=shift_id,
            old_state=old_state,
            new_state=None,
            result="SUCCESS",
        )
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["get"], permission_classes=[IsVolunteer], url_path="recommendations")
    def recommendations(self, request):
        """Recommend non-overlapping, open PUBLISHED shifts for the authenticated Volunteer."""
        volunteer, _ = Volunteer.objects.get_or_create(user=request.user)
        confirmed = list(
            Signup.objects.select_related("shift").filter(volunteer=volunteer, status=SignupStatus.CONFIRMED)
        )
        candidates = (
            Shift.objects.select_related("event", "zone")
            .filter(status=ShiftStatus.PUBLISHED, confirmed_count__lt=F("capacity"), end_at__gt=timezone.now())
            .order_by("start_at")
        )
        recommended = []
        for sh in candidates:
            if any(s.shift_id == sh.id for s in confirmed):
                continue
            if any(s.shift.start_at < sh.end_at and s.shift.end_at > sh.start_at for s in confirmed):
                continue
            recommended.append(sh)
        return Response(ShiftSerializer(recommended[:10], many=True).data)

    @action(detail=False, methods=["get"], permission_classes=[IsZoneLeadOrAbove], url_path="understaffed")
    def understaffed(self, request):
        """List published shifts with open vacancies scoped to the caller's role."""
        qs = self.get_queryset().filter(
            status=ShiftStatus.PUBLISHED,
            confirmed_count__lt=F("capacity"),
        ).order_by("confirmed_count", "start_at")
        user = request.user
        if user.role == UserRole.ORGANIZER:
            qs = qs.filter(event__organizer=user)
        elif user.role == UserRole.ZONE_LEAD:
            qs = qs.filter(zone__zone_lead=user)
        return Response(ShiftSerializer(qs[:20], many=True).data)

    @action(detail=True, methods=["get"], permission_classes=[IsOrganizerOrAdmin], url_path="suggested-volunteers")
    def suggested_volunteers(self, request, pk=None):
        """Suggest approved volunteers who have no overlapping confirmed shift."""
        shift = self.get_object()
        self._check_owner(shift.event)
        clashing_volunteer_ids = Signup.objects.filter(
            status=SignupStatus.CONFIRMED,
            shift__start_at__lt=shift.end_at,
            shift__end_at__gt=shift.start_at,
        ).values_list("volunteer_id", flat=True)
        available = Volunteer.objects.select_related("user").filter(
            user__is_active=True,
            user__approval_status=ApprovalStatus.APPROVED,
        ).exclude(id__in=clashing_volunteer_ids)
        return Response(VolunteerSerializer(available[:15], many=True).data)
