from rest_framework import serializers
from .models import Event


class EventSerializer(serializers.ModelSerializer):
    organizer_name = serializers.CharField(source="organizer.full_name", read_only=True)
    organizer_code = serializers.CharField(source="organizer.user_code", read_only=True)
    zone_count = serializers.IntegerField(source="zones.count", read_only=True)
    shift_count = serializers.IntegerField(source="shifts.count", read_only=True)

    class Meta:
        model = Event
        fields = [
            "id",
            "event_code",
            "organizer",
            "organizer_name",
            "organizer_code",
            "title",
            "description",
            "location_name",
            "start_at",
            "end_at",
            "status",
            "zone_count",
            "shift_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "event_code", "organizer", "created_at", "updated_at"]

    def validate(self, attrs):
        start_at = attrs.get("start_at", getattr(self.instance, "start_at", None))
        end_at = attrs.get("end_at", getattr(self.instance, "end_at", None))
        if start_at and end_at and end_at <= start_at:
            raise serializers.ValidationError({"end_at": "Event end time must be after start time."})
        return attrs
