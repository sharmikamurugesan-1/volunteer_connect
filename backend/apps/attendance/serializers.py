from rest_framework import serializers
from .models import Attendance


class AttendanceSerializer(serializers.ModelSerializer):
    signup_code = serializers.CharField(source="signup.signup_code", read_only=True)
    volunteer_name = serializers.CharField(source="signup.volunteer.user.full_name", read_only=True)
    shift_code = serializers.CharField(source="signup.shift.shift_code", read_only=True)
    shift_title = serializers.CharField(source="signup.shift.title", read_only=True)
    zone_name = serializers.CharField(source="signup.shift.zone.name", read_only=True)

    class Meta:
        model = Attendance
        fields = [
            "id",
            "attendance_code",
            "qr_token",
            "signup",
            "signup_code",
            "volunteer_name",
            "shift_code",
            "shift_title",
            "zone_name",
            "status",
            "is_late",
            "checked_in_at",
            "checked_out_at",
            "recorded_by",
            "notes",
            "correction_reason",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "attendance_code",
            "qr_token",
            "signup",
            "is_late",
            "recorded_by",
            "created_at",
            "updated_at",
        ]
