from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import UserRole
from apps.accounts.permissions import IsApprovedUser, IsZoneLeadOrAbove
from apps.audit.services import record_audit
from apps.realtime.broadcasters import broadcast_attendance_updated, broadcast_audit_created
from apps.signups.models import SignupStatus
from .models import Attendance, AttendanceStatus
from .serializers import AttendanceSerializer


class AttendanceListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsApprovedUser]
    serializer_class = AttendanceSerializer
    filterset_fields = ["status", "signup__shift", "signup__shift__zone", "is_late"]

    def get_queryset(self):
        user = self.request.user
        qs = Attendance.objects.select_related(
            "signup",
            "signup__shift",
            "signup__shift__zone",
            "signup__shift__event",
            "signup__volunteer__user",
        ).filter(signup__status=SignupStatus.CONFIRMED)
        if user.role == UserRole.ADMINISTRATOR:
            return qs
        if user.role == UserRole.ORGANIZER:
            return qs.filter(signup__shift__event__organizer=user)
        if user.role == UserRole.ZONE_LEAD:
            return qs.filter(signup__shift__zone__zone_lead=user)
        return qs.filter(signup__volunteer__user=user)


class AttendanceUpdateView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsZoneLeadOrAbove]
    serializer_class = AttendanceSerializer
    queryset = Attendance.objects.select_related("signup__shift__zone", "signup__shift__event")

    @transaction.atomic
    def perform_update(self, serializer):
        instance = serializer.instance
        user = self.request.user
        if user.role == UserRole.ZONE_LEAD and instance.signup.shift.zone.zone_lead_id != user.id:
            raise PermissionDenied("You can only mark attendance for your assigned zones.")
        if user.role == UserRole.ORGANIZER and instance.signup.shift.event.organizer_id != user.id:
            raise PermissionDenied("You can only mark attendance for events you organize.")

        old_state = {"status": instance.status}
        new_status = serializer.validated_data.get("status", instance.status)
        extra = {"recorded_by": user}
        if new_status == AttendanceStatus.CHECKED_IN and not instance.checked_in_at:
            now = timezone.now()
            extra["checked_in_at"] = now
            extra["is_late"] = now > (instance.signup.shift.start_at + timedelta(minutes=15))
        if new_status == AttendanceStatus.COMPLETED and not instance.checked_out_at:
            extra["checked_out_at"] = timezone.now()

        updated = serializer.save(**extra)
        audit = record_audit(
            actor=user,
            actor_role=user.role,
            action="ATTENDANCE_CORRECTED" if updated.correction_reason else "ATTENDANCE_UPDATED",
            target_model="Attendance",
            target_id=str(updated.id),
            old_state=old_state,
            new_state={"status": updated.status, "is_late": updated.is_late},
            result="SUCCESS",
            reason=updated.correction_reason,
        )
        transaction.on_commit(lambda: broadcast_attendance_updated(updated))
        transaction.on_commit(lambda: broadcast_audit_created(audit))


class AttendanceQRView(APIView):
    """Retrieve unique QR payload for an authorized volunteer's attendance record."""

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request, pk):
        att = generics.get_object_or_404(
            Attendance.objects.select_related("signup__volunteer__user", "signup__shift__zone", "signup__shift__event"),
            pk=pk,
        )
        user = request.user
        allowed = (
            user.role == UserRole.ADMINISTRATOR
            or att.signup.volunteer.user_id == user.id
            or (user.role == UserRole.ORGANIZER and att.signup.shift.event.organizer_id == user.id)
            or (user.role == UserRole.ZONE_LEAD and att.signup.shift.zone.zone_lead_id == user.id)
        )
        if not allowed:
            raise PermissionDenied("Not authorized to view this QR token.")
        return Response(
            {
                "attendance_id": str(att.id),
                "attendance_code": att.attendance_code,
                "qr_token": str(att.qr_token),
                "shift_code": att.signup.shift.shift_code,
                "status": att.status,
            }
        )


class AttendanceQRScanView(APIView):
    """Secure QR Check-In / Check-Out with duplicate-scan prevention & late-arrival detection."""

    permission_classes = [IsZoneLeadOrAbove]

    @transaction.atomic
    def post(self, request):
        qr_token = request.data.get("qr_token")
        scan_action = request.data.get("action", "CHECK_IN")
        if not qr_token:
            return Response({"error": {"code": "VALIDATION_ERROR", "message": "qr_token is required.", "details": {}}}, status=400)

        att = generics.get_object_or_404(
            Attendance.objects.select_for_update().select_related("signup__shift__zone", "signup__shift__event", "signup__volunteer__user"),
            qr_token=qr_token,
        )
        user = request.user
        if user.role == UserRole.ZONE_LEAD and att.signup.shift.zone.zone_lead_id != user.id:
            raise PermissionDenied("You can only scan QR tokens for your assigned zones.")
        if user.role == UserRole.ORGANIZER and att.signup.shift.event.organizer_id != user.id:
            raise PermissionDenied("You can only scan QR tokens for events you organize.")

        now = timezone.now()
        old_state = {"status": att.status}

        if scan_action == "CHECK_IN":
            if att.status in (AttendanceStatus.CHECKED_IN, AttendanceStatus.COMPLETED):
                return Response(
                    {"error": {"code": "DUPLICATE_SCAN", "message": "Volunteer already checked in.", "details": {}}},
                    status=status.HTTP_409_CONFLICT,
                )
            att.status = AttendanceStatus.CHECKED_IN
            att.checked_in_at = now
            att.is_late = now > (att.signup.shift.start_at + timedelta(minutes=15))
            att.recorded_by = user
            att.save(update_fields=["status", "checked_in_at", "is_late", "recorded_by", "updated_at"])
        elif scan_action == "CHECK_OUT":
            if att.status != AttendanceStatus.CHECKED_IN:
                return Response(
                    {"error": {"code": "INVALID_SCAN_STATE", "message": "Volunteer must be checked in before check-out.", "details": {}}},
                    status=status.HTTP_409_CONFLICT,
                )
            att.status = AttendanceStatus.COMPLETED
            att.checked_out_at = now
            att.recorded_by = user
            att.save(update_fields=["status", "checked_out_at", "recorded_by", "updated_at"])
        else:
            return Response({"error": {"code": "VALIDATION_ERROR", "message": "action must be CHECK_IN or CHECK_OUT.", "details": {}}}, status=400)

        audit = record_audit(
            actor=user,
            actor_role=user.role,
            action=f"QR_{scan_action}",
            target_model="Attendance",
            target_id=str(att.id),
            old_state=old_state,
            new_state={"status": att.status, "is_late": att.is_late},
            result="SUCCESS",
        )
        transaction.on_commit(lambda: broadcast_attendance_updated(att))
        transaction.on_commit(lambda: broadcast_audit_created(audit))
        return Response(AttendanceSerializer(att).data)
