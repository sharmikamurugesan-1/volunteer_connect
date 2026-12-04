from django.db import transaction
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import UserRole
from apps.accounts.permissions import IsApprovedUser, IsOrganizerOrAdmin, IsVolunteer
from apps.audit.services import record_audit
from apps.scheduling.models import Shift, ShiftStatus
from apps.volunteers.models import Volunteer
from .models import ShiftSwapRequest, Signup, SignupStatus, SwapStatus, WaitlistEntry, WaitlistStatus
from .serializers import ShiftSwapRequestSerializer, SignupSerializer, WaitlistEntrySerializer
from .services import SchedulingError, check_shift_conflicts, create_signup, withdraw_signup


def _error_response(exc: SchedulingError) -> Response:
    return Response(
        {"error": {"code": exc.code, "message": exc.message, "details": exc.details}},
        status=exc.status_code,
    )


class SignupListCreateView(generics.ListCreateAPIView):
    """Concurrency-safe, idempotent Signup list & create."""

    serializer_class = SignupSerializer
    filterset_fields = ["shift", "status", "shift__event"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsVolunteer()]
        return [IsAuthenticated(), IsApprovedUser()]

    def get_queryset(self):
        user = self.request.user
        qs = Signup.objects.select_related("shift", "shift__event", "shift__zone", "volunteer", "volunteer__user")
        if user.role == UserRole.ADMINISTRATOR:
            return qs
        if user.role == UserRole.ORGANIZER:
            return qs.filter(shift__event__organizer=user)
        if user.role == UserRole.ZONE_LEAD:
            return qs.filter(shift__zone__zone_lead=user)
        return qs.filter(volunteer__user=user)

    def create(self, request, *args, **kwargs):
        shift_id = request.data.get("shift") or request.data.get("shift_id")
        if not shift_id:
            return Response(
                {"error": {"code": "VALIDATION_ERROR", "message": "shift_id is required.", "details": {}}},
                status=400,
            )
        idempotency_key = request.headers.get("Idempotency-Key", "").strip()
        try:
            status_code, data = create_signup(
                user=request.user,
                shift_id=shift_id,
                idempotency_key=idempotency_key,
                request_path=request.path,
                serializer_cls=SignupSerializer,
            )
            return Response(data, status=status_code)
        except SchedulingError as exc:
            return _error_response(exc)


class SignupDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated, IsApprovedUser]
    serializer_class = SignupSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Signup.objects.select_related("shift", "shift__event", "shift__zone", "volunteer", "volunteer__user")
        if user.role == UserRole.ADMINISTRATOR:
            return qs
        if user.role == UserRole.ORGANIZER:
            return qs.filter(shift__event__organizer=user)
        if user.role == UserRole.ZONE_LEAD:
            return qs.filter(shift__zone__zone_lead=user)
        return qs.filter(volunteer__user=user)


class SignupWithdrawView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedUser]

    def post(self, request, pk):
        idempotency_key = request.headers.get("Idempotency-Key", "").strip()
        try:
            status_code, data = withdraw_signup(
                user=request.user,
                signup_id=pk,
                idempotency_key=idempotency_key,
                request_path=request.path,
                serializer_cls=SignupSerializer,
            )
            return Response(data, status=status_code)
        except SchedulingError as exc:
            return _error_response(exc)


class ShiftConflictCheckView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request, shift_id):
        return Response(check_shift_conflicts(user=request.user, shift_id=shift_id))


class WaitlistListCreateView(generics.ListCreateAPIView):
    """Join or view shift waitlist entries."""

    serializer_class = WaitlistEntrySerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsVolunteer()]
        return [IsAuthenticated(), IsApprovedUser()]

    def get_queryset(self):
        user = self.request.user
        qs = WaitlistEntry.objects.select_related("shift", "volunteer__user")
        if user.role == UserRole.ADMINISTRATOR:
            return qs
        if user.role == UserRole.ORGANIZER:
            return qs.filter(shift__event__organizer=user)
        return qs.filter(volunteer__user=user)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        shift = generics.get_object_or_404(Shift, pk=request.data.get("shift"))
        if shift.status != ShiftStatus.PUBLISHED:
            return Response({"error": {"code": "INVALID_SHIFT_STATE", "message": "Shift is not published.", "details": {}}}, status=409)
        volunteer, _ = Volunteer.objects.get_or_create(user=request.user)
        if Signup.objects.filter(volunteer=volunteer, shift=shift, status=SignupStatus.CONFIRMED).exists():
            return Response({"error": {"code": "DUPLICATE_SIGNUP", "message": "Already confirmed for this shift.", "details": {}}}, status=409)
        if WaitlistEntry.objects.filter(volunteer=volunteer, shift=shift, status=WaitlistStatus.WAITING).exists():
            return Response({"error": {"code": "ALREADY_WAITLISTED", "message": "Already on waitlist.", "details": {}}}, status=409)
        entry = WaitlistEntry.objects.create(shift=shift, volunteer=volunteer, status=WaitlistStatus.WAITING)
        record_audit(
            actor=request.user,
            actor_role=request.user.role,
            action="WAITLIST_JOINED",
            target_model="WaitlistEntry",
            target_id=str(entry.id),
            old_state=None,
            new_state={"shift_code": shift.shift_code},
            result="SUCCESS",
        )
        return Response(WaitlistEntrySerializer(entry).data, status=status.HTTP_201_CREATED)


class WaitlistCancelView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedUser]

    @transaction.atomic
    def post(self, request, pk):
        entry = generics.get_object_or_404(WaitlistEntry.objects.select_related("volunteer__user"), pk=pk)
        if entry.volunteer.user_id != request.user.id and request.user.role != UserRole.ADMINISTRATOR:
            raise PermissionDenied("Not authorized to cancel this waitlist entry.")
        entry.status = WaitlistStatus.CANCELLED
        entry.save(update_fields=["status", "updated_at"])
        return Response(WaitlistEntrySerializer(entry).data)


class ShiftSwapListCreateView(generics.ListCreateAPIView):
    """Create or list shift swap requests."""

    serializer_class = ShiftSwapRequestSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsVolunteer()]
        return [IsAuthenticated(), IsApprovedUser()]

    def get_queryset(self):
        user = self.request.user
        qs = ShiftSwapRequest.objects.select_related("signup__shift", "target_shift", "requested_by__user")
        if user.role == UserRole.ADMINISTRATOR:
            return qs
        if user.role == UserRole.ORGANIZER:
            return qs.filter(signup__shift__event__organizer=user)
        return qs.filter(requested_by__user=user)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        volunteer, _ = Volunteer.objects.get_or_create(user=request.user)
        signup = generics.get_object_or_404(Signup.objects.select_related("shift"), pk=request.data.get("signup"), volunteer=volunteer)
        if signup.status != SignupStatus.CONFIRMED:
            return Response({"error": {"code": "INVALID_STATE", "message": "Only confirmed signups can be swapped.", "details": {}}}, status=409)
        target_shift = generics.get_object_or_404(Shift, pk=request.data.get("target_shift"), status=ShiftStatus.PUBLISHED)
        swap = ShiftSwapRequest.objects.create(
            signup=signup,
            requested_by=volunteer,
            target_shift=target_shift,
            reason=request.data.get("reason", ""),
        )
        record_audit(
            actor=request.user,
            actor_role=request.user.role,
            action="SWAP_REQUESTED",
            target_model="ShiftSwapRequest",
            target_id=str(swap.id),
            old_state=None,
            new_state={"source": signup.shift.shift_code, "target": target_shift.shift_code},
            result="SUCCESS",
        )
        return Response(ShiftSwapRequestSerializer(swap).data, status=status.HTTP_201_CREATED)


class ShiftSwapReviewView(APIView):
    permission_classes = [IsOrganizerOrAdmin]

    @transaction.atomic
    def post(self, request, pk):
        swap = generics.get_object_or_404(
            ShiftSwapRequest.objects.select_for_update().select_related("signup__shift__event", "requested_by__user", "target_shift"),
            pk=pk,
        )
        if request.user.role == UserRole.ORGANIZER and swap.signup.shift.event.organizer_id != request.user.id:
            raise PermissionDenied("Not authorized to review swaps for this event.")
        decision = request.data.get("decision")
        if swap.status != SwapStatus.PENDING:
            return Response({"error": {"code": "INVALID_STATE", "message": "Swap already reviewed.", "details": {}}}, status=409)
        if decision == "REJECT":
            swap.status = SwapStatus.REJECTED
            swap.reviewed_by = request.user
            swap.save(update_fields=["status", "reviewed_by", "updated_at"])
            return Response(ShiftSwapRequestSerializer(swap).data)
        if decision == "APPROVE":
            try:
                withdraw_signup(user=request.user, signup_id=swap.signup_id, serializer_cls=SignupSerializer)
                create_signup(user=swap.requested_by.user, shift_id=swap.target_shift_id, serializer_cls=SignupSerializer)
            except SchedulingError as exc:
                return _error_response(exc)
            swap.status = SwapStatus.APPROVED
            swap.reviewed_by = request.user
            swap.save(update_fields=["status", "reviewed_by", "updated_at"])
            return Response(ShiftSwapRequestSerializer(swap).data)
        return Response({"error": {"code": "VALIDATION_ERROR", "message": "decision must be APPROVE or REJECT.", "details": {}}}, status=400)
