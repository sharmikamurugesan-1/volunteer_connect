from rest_framework import serializers
from .models import ShiftSwapRequest, Signup, WaitlistEntry


class SignupSerializer(serializers.ModelSerializer):
    shift_code = serializers.CharField(source="shift.shift_code", read_only=True)
    shift_title = serializers.CharField(source="shift.title", read_only=True)
    shift_start_at = serializers.DateTimeField(source="shift.start_at", read_only=True)
    shift_end_at = serializers.DateTimeField(source="shift.end_at", read_only=True)
    event_id = serializers.UUIDField(source="shift.event_id", read_only=True)
    event_title = serializers.CharField(source="shift.event.title", read_only=True)
    zone_name = serializers.CharField(source="shift.zone.name", read_only=True)
    volunteer_code = serializers.CharField(source="volunteer.volunteer_code", read_only=True)
    volunteer_name = serializers.CharField(source="volunteer.user.full_name", read_only=True)

    class Meta:
        model = Signup
        fields = [
            "id",
            "signup_code",
            "shift",
            "shift_code",
            "shift_title",
            "shift_start_at",
            "shift_end_at",
            "event_id",
            "event_title",
            "zone_name",
            "volunteer",
            "volunteer_code",
            "volunteer_name",
            "status",
            "signed_up_at",
            "withdrawn_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "signup_code",
            "volunteer",
            "status",
            "signed_up_at",
            "withdrawn_at",
            "created_at",
            "updated_at",
        ]


class WaitlistEntrySerializer(serializers.ModelSerializer):
    shift_code = serializers.CharField(source="shift.shift_code", read_only=True)
    shift_title = serializers.CharField(source="shift.title", read_only=True)
    volunteer_code = serializers.CharField(source="volunteer.volunteer_code", read_only=True)

    class Meta:
        model = WaitlistEntry
        fields = ["id", "shift", "shift_code", "shift_title", "volunteer", "volunteer_code", "status", "created_at"]
        read_only_fields = ["id", "volunteer", "status", "created_at"]


class ShiftSwapRequestSerializer(serializers.ModelSerializer):
    source_shift_code = serializers.CharField(source="signup.shift.shift_code", read_only=True)
    target_shift_code = serializers.CharField(source="target_shift.shift_code", read_only=True)
    volunteer_code = serializers.CharField(source="requested_by.volunteer_code", read_only=True)

    class Meta:
        model = ShiftSwapRequest
        fields = [
            "id",
            "signup",
            "source_shift_code",
            "target_shift",
            "target_shift_code",
            "requested_by",
            "volunteer_code",
            "status",
            "reason",
            "created_at",
        ]
        read_only_fields = ["id", "requested_by", "status", "created_at"]
