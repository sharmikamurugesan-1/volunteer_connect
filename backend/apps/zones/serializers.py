from rest_framework import serializers
from apps.accounts.models import ApprovalStatus, UserRole
from .models import Zone


class ZoneSerializer(serializers.ModelSerializer):
    event_code = serializers.CharField(source="event.event_code", read_only=True)
    event_title = serializers.CharField(source="event.title", read_only=True)
    zone_lead_name = serializers.CharField(source="zone_lead.full_name", read_only=True, default=None)

    class Meta:
        model = Zone
        fields = [
            "id",
            "zone_code",
            "event",
            "event_code",
            "event_title",
            "zone_lead",
            "zone_lead_name",
            "name",
            "description",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "zone_code", "created_at", "updated_at"]

    def validate_zone_lead(self, value):
        if value is not None:
            if value.role != UserRole.ZONE_LEAD or value.approval_status != ApprovalStatus.APPROVED:
                raise serializers.ValidationError("Assigned user must be an approved Zone Lead.")
        return value
