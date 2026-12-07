from django.core.management import call_command
from django.db.models import F, Sum
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import ApprovalStatus, User, UserRole
from apps.accounts.permissions import IsZoneLeadOrAbove
from apps.attendance.models import Attendance, AttendanceStatus
from apps.audit.models import AuditLog
from apps.events.models import Event
from apps.notifications.models import Announcement
from apps.scheduling.models import Shift, ShiftStatus
from apps.signups.models import Signup, SignupStatus


def _scoped_querysets(user, event_id=None):
    events = Event.objects.all()
    shifts = Shift.objects.select_related("event", "zone").all()
    signups = Signup.objects.filter(status=SignupStatus.CONFIRMED)
    attendances = Attendance.objects.select_related("signup__shift__zone", "signup__volunteer__user").all()
    announcements = Announcement.objects.all()

    if event_id:
        events = events.filter(pk=event_id)
        shifts = shifts.filter(event_id=event_id)
        signups = signups.filter(shift__event_id=event_id)
        attendances = attendances.filter(signup__shift__event_id=event_id)
        announcements = announcements.filter(event_id=event_id)

    if user.role == UserRole.ORGANIZER:
        events = events.filter(organizer=user)
        shifts = shifts.filter(event__organizer=user)
        signups = signups.filter(shift__event__organizer=user)
        attendances = attendances.filter(signup__shift__event__organizer=user)
        announcements = announcements.filter(event__organizer=user)
    elif user.role == UserRole.ZONE_LEAD:
        shifts = shifts.filter(zone__zone_lead=user)
        signups = signups.filter(shift__zone__zone_lead=user)
        attendances = attendances.filter(signup__shift__zone__zone_lead=user)
        announcements = announcements.filter(zone__zone_lead=user)

    return events, shifts, signups, attendances, announcements


class AnalyticsSummaryView(APIView):
    permission_classes = [IsZoneLeadOrAbove]

    def get(self, request):
        events, shifts, signups, _, _ = _scoped_querysets(request.user, request.query_params.get("event_id"))
        agg = shifts.aggregate(total_capacity=Sum("capacity"), total_confirmed=Sum("confirmed_count"))
        cap = agg["total_capacity"] or 0
        conf = agg["total_confirmed"] or 0
        return Response(
            {
                "total_events": events.count(),
                "total_shifts": shifts.count(),
                "total_capacity": cap,
                "total_confirmed": conf,
                "fill_rate_pct": round((conf / cap) * 100, 1) if cap > 0 else 0.0,
                "active_signups": signups.count(),
            }
        )


class CommandCenterView(APIView):
    """Live Event Command Center telemetry scoped strictly to the caller's role."""

    permission_classes = [IsZoneLeadOrAbove]

    def get(self, request):
        user = request.user
        event_id = request.query_params.get("event_id")
        events, shifts, signups, attendances, announcements = _scoped_querysets(user, event_id)

        att_counts = {
            "expected": attendances.filter(status=AttendanceStatus.EXPECTED).count(),
            "checked_in": attendances.filter(status=AttendanceStatus.CHECKED_IN).count(),
            "completed": attendances.filter(status=AttendanceStatus.COMPLETED).count(),
            "no_show": attendances.filter(status=AttendanceStatus.NO_SHOW).count(),
        }

        over_cap_shifts = shifts.filter(is_over_capacity=True)
        understaffed_shifts = shifts.filter(status=ShiftStatus.PUBLISHED, confirmed_count__lt=F("capacity"))

        alerts = []
        for s in over_cap_shifts[:5]:
            alerts.append({"severity": "WARNING", "code": "CP5_OVER_CAPACITY", "message": f"{s.shift_code} ({s.title}) is over capacity ({s.confirmed_count}/{s.capacity})."})
        for s in understaffed_shifts.filter(confirmed_count=0)[:5]:
            alerts.append({"severity": "INFO", "code": "UNSTAFFED_SHIFT", "message": f"{s.shift_code} ({s.title}) has 0 confirmed volunteers."})

        audit_qs = AuditLog.objects.all() if user.role == UserRole.ADMINISTRATOR else AuditLog.objects.filter(actor=user)
        last_activity = [
            {"action": a.action, "target_model": a.target_model, "result": a.result, "created_at": a.created_at.isoformat()}
            for a in audit_qs[:5]
        ]

        pending_roles = User.objects.filter(approval_status=ApprovalStatus.PENDING).count() if user.role == UserRole.ADMINISTRATOR else 0
        total_users = User.objects.count() if user.role == UserRole.ADMINISTRATOR else 0
        role_distribution = (
            {
                "volunteer": User.objects.filter(role=UserRole.VOLUNTEER).count(),
                "organizer": User.objects.filter(role=UserRole.ORGANIZER).count(),
                "zone_lead": User.objects.filter(role=UserRole.ZONE_LEAD).count(),
                "administrator": User.objects.filter(role=UserRole.ADMINISTRATOR).count(),
            }
            if user.role == UserRole.ADMINISTRATOR
            else None
        )

        return Response(
            {
                "attendance_counts": att_counts,
                "active_volunteers": signups.values("volunteer_id").distinct().count(),
                "pending_role_approvals": pending_roles,
                "total_users": total_users,
                "role_distribution": role_distribution,
                "shift_occupancy": [
                    {
                        "shift_code": s.shift_code,
                        "title": s.title,
                        "zone_name": s.zone.name,
                        "confirmed_count": s.confirmed_count,
                        "capacity": s.capacity,
                        "is_over_capacity": s.is_over_capacity,
                    }
                    for s in shifts[:12]
                ],
                "critical_alerts": alerts,
                "last_activity": last_activity,
                "recent_announcements": [
                    {"code": ann.announcement_code, "title": ann.title, "priority": ann.priority}
                    for ann in announcements[:5]
                ],
            }
        )


class OperationsCopilotQueryView(APIView):
    """
    Rule-based Operations Copilot (no external LLM provider).
    Answers operational queries strictly within the caller's RBAC scope.
    """

    permission_classes = [IsZoneLeadOrAbove]

    def post(self, request):
        query_text = str(request.data.get("query", "")).strip().lower()
        if not query_text:
            return Response({"error": {"code": "VALIDATION_ERROR", "message": "query is required.", "details": {}}}, status=400)

        _, shifts, _, attendances, _ = _scoped_querysets(request.user, request.data.get("event_id"))

        if "understaffed" in query_text or "open" in query_text or "vacanc" in query_text:
            open_shifts = shifts.filter(status=ShiftStatus.PUBLISHED, confirmed_count__lt=F("capacity"))[:10]
            data = [{"shift_code": s.shift_code, "title": s.title, "zone": s.zone.name, "vacancies": s.vacancies} for s in open_shifts]
            summary = f"Found {len(data)} published shifts with open vacancies in your authorized scope."
            suggested_action = {"action": "BROADCAST_RECRUITMENT", "requires_confirmation": True}
        elif "missing" in query_text or "check-in" in query_text or "no show" in query_text:
            missing = attendances.filter(status__in=[AttendanceStatus.EXPECTED, AttendanceStatus.NO_SHOW])[:10]
            data = [{"attendance_code": a.attendance_code, "volunteer": a.signup.volunteer.user.full_name, "shift_code": a.signup.shift.shift_code, "status": a.status} for a in missing]
            summary = f"Found {len(data)} attendance records currently EXPECTED or NO_SHOW."
            suggested_action = {"action": "FLAG_NO_SHOW", "requires_confirmation": True}
        elif "over" in query_text or "capacity" in query_text:
            over = shifts.filter(is_over_capacity=True)[:10]
            data = [{"shift_code": s.shift_code, "title": s.title, "confirmed": s.confirmed_count, "capacity": s.capacity} for s in over]
            summary = f"Found {len(data)} shifts currently flagged as CP-5 over capacity."
            suggested_action = {"action": "REVIEW_CAPACITY", "requires_confirmation": True}
        else:
            agg = shifts.aggregate(cap=Sum("capacity"), conf=Sum("confirmed_count"))
            data = [{"total_shifts": shifts.count(), "total_capacity": agg["cap"] or 0, "total_confirmed": agg["conf"] or 0}]
            summary = "Operational summary generated from live database records."
            suggested_action = None

        return Response(
            {
                "engine": "rule-based-v1",
                "disclaimer": "Deterministic rule-based operational query engine (no external AI provider).",
                "summary": summary,
                "results": data,
                "suggested_action": suggested_action,
            }
        )


class PublicOverviewView(APIView):
    """Public read-only overview metrics for the entry Command Center (auto-seeds if DB is empty)."""

    permission_classes = [AllowAny]

    def get(self, request):
        if Event.objects.count() == 0 or User.objects.count() < 248:
            try:
                call_command("seed_data", scale="full")
            except Exception:
                pass

        total_users = User.objects.count()
        pending_approvals = User.objects.filter(approval_status=ApprovalStatus.PENDING).count()
        published_events = Event.objects.all().order_by("start_at")
        shifts_qs = Shift.objects.select_related("event", "zone").all().order_by("shift_code")
        agg = shifts_qs.aggregate(total_capacity=Sum("capacity"), total_confirmed=Sum("confirmed_count"))
        cap = agg["total_capacity"] or 0
        conf = agg["total_confirmed"] or 0

        return Response(
            {
                "total_users": total_users,
                "pending_approvals": pending_approvals,
                "total_events": published_events.count(),
                "active_signups": Signup.objects.filter(status=SignupStatus.CONFIRMED).count(),
                "active_shifts": shifts_qs.filter(status=ShiftStatus.PUBLISHED).count(),
                "total_shifts": shifts_qs.count(),
                "fill_rate_pct": round((conf / cap) * 100) if cap > 0 else 0,
                "role_distribution": {
                    "volunteer": User.objects.filter(role=UserRole.VOLUNTEER).count(),
                    "organizer": User.objects.filter(role=UserRole.ORGANIZER).count(),
                    "zone_lead": User.objects.filter(role=UserRole.ZONE_LEAD).count(),
                    "administrator": User.objects.filter(role=UserRole.ADMINISTRATOR).count(),
                },
                "shift_occupancy": [
                    {
                        "id": str(s.id),
                        "shift_code": s.shift_code,
                        "title": s.title,
                        "confirmed_count": s.confirmed_count,
                        "capacity": s.capacity,
                    }
                    for s in shifts_qs[:4]
                ],
                "upcoming_events": [
                    {
                        "id": str(e.id),
                        "title": e.title,
                        "start_at": e.start_at.isoformat(),
                        "location_name": e.location_name,
                        "status": e.status,
                    }
                    for e in published_events[:5]
                ],
                "recent_activity": [
                    {
                        "id": str(a.id),
                        "action": a.action,
                        "target_model": a.target_model,
                        "result": a.result,
                        "created_at": a.created_at.isoformat(),
                    }
                    for a in AuditLog.objects.all()[:3]
                ],
            }
        )
