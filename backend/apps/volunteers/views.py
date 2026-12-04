from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import UserRole
from apps.accounts.permissions import IsVolunteer, IsZoneLeadOrAbove
from apps.attendance.models import Attendance, AttendanceStatus
from apps.audit.services import record_audit
from apps.signups.models import Signup, SignupStatus
from .models import Volunteer
from .serializers import VolunteerSerializer


class VolunteerMeView(generics.RetrieveUpdateAPIView):
    """Volunteer views or updates only their own profile."""

    permission_classes = [IsAuthenticated, IsVolunteer]
    serializer_class = VolunteerSerializer

    def get_object(self):
        profile, _ = Volunteer.objects.get_or_create(user=self.request.user)
        return profile

    def perform_update(self, serializer):
        old_state = {
            "skills_summary": serializer.instance.skills_summary,
            "availability_notes": serializer.instance.availability_notes,
        }
        instance = serializer.save()
        record_audit(
            actor=self.request.user,
            actor_role=self.request.user.role,
            action="VOLUNTEER_PROFILE_UPDATED",
            target_model="Volunteer",
            target_id=str(instance.id),
            old_state=old_state,
            new_state={
                "skills_summary": instance.skills_summary,
                "availability_notes": instance.availability_notes,
            },
            result="SUCCESS",
        )


class VolunteerListView(generics.ListAPIView):
    """Authorized coordinators/admins list volunteers with server-side search."""

    permission_classes = [IsZoneLeadOrAbove]
    serializer_class = VolunteerSerializer
    filterset_fields = ["user__approval_status"]
    search_fields = ["volunteer_code", "user__full_name", "user__email", "skills_summary"]

    def get_queryset(self):
        user = self.request.user
        qs = Volunteer.objects.select_related("user").all()
        if user.role == UserRole.ADMINISTRATOR or user.role == UserRole.ORGANIZER:
            return qs
        # ZONE_LEAD sees volunteers signed up in their assigned zones
        return qs.filter(signups__shift__zone__zone_lead=user).distinct()


class VolunteerDetailView(generics.RetrieveAPIView):
    permission_classes = [IsZoneLeadOrAbove]
    serializer_class = VolunteerSerializer
    queryset = Volunteer.objects.select_related("user").all()


class VolunteerEngagementView(APIView):
    """Contribution history, verified hours, rule-based achievements & certificate eligibility."""

    permission_classes = [IsAuthenticated, IsVolunteer]

    def get(self, request):
        volunteer, _ = Volunteer.objects.get_or_create(user=request.user)
        completed_att = Attendance.objects.select_related("signup__shift__zone", "signup__shift__event").filter(
            signup__volunteer=volunteer, status=AttendanceStatus.COMPLETED
        )
        total_hours = 0.0
        distinct_zones = set()
        history = []
        for att in completed_att:
            shift = att.signup.shift
            hours = round((shift.end_at - shift.start_at).total_seconds() / 3600.0, 2)
            total_hours += max(0.0, hours)
            distinct_zones.add(shift.zone_id)
            history.append(
                {
                    "attendance_code": att.attendance_code,
                    "shift_code": shift.shift_code,
                    "shift_title": shift.title,
                    "event_title": shift.event.title,
                    "hours": hours,
                    "completed_at": att.checked_out_at.isoformat() if att.checked_out_at else att.updated_at.isoformat(),
                }
            )

        completed_count = completed_att.count()
        confirmed_count = Signup.objects.filter(volunteer=volunteer, status=SignupStatus.CONFIRMED).count()

        achievements = []
        if completed_count >= 1:
            achievements.append({"code": "FIRST_SHIFT", "title": "First Shift Completed", "earned": True})
        if total_hours >= 5.0:
            achievements.append({"code": "FIVE_HOURS", "title": "5+ Verified Hours", "earned": True})
        if len(distinct_zones) >= 2:
            achievements.append({"code": "MULTI_ZONE", "title": "Multi-Zone Contributor", "earned": True})

        return Response(
            {
                "volunteer_code": volunteer.volunteer_code,
                "verified_hours": round(total_hours, 2),
                "completed_shifts": completed_count,
                "active_confirmed_shifts": confirmed_count,
                "achievements": achievements,
                "certificate": {
                    "eligible": completed_count >= 1,
                    "certificate_code": f"CERT-{volunteer.volunteer_code}" if completed_count >= 1 else None,
                    "verified_hours": round(total_hours, 2),
                },
                "contribution_history": history,
            }
        )
