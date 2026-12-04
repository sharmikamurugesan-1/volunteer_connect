from rest_framework import serializers
from .models import Shift


class ShiftSerializer(serializers.ModelSerializer):
    event_code = serializers.CharField(source="event.event_code", read_only=True)
    event_title = serializers.CharField(source="event.title", read_only=True)
    zone_code = serializers.CharField(source="zone.zone_code", read_only=True)
    zone_name = serializers.CharField(source="zone.name", read_only=True)
    vacancies = serializers.IntegerField(read_only=True)

    class Meta:
        model = Shift
        fields = [
            "id",
            "shift_code",
            "event",
            "event_code",
            "event_title",
            "zone",
            "zone_code",
            "zone_name",
            "title",
            "start_at",
            "end_at",
            "capacity",
            "confirmed_count",
            "vacancies",
            "is_over_capacity",
            "status",
            "version",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "shift_code",
            "confirmed_count",
            "vacancies",
            "is_over_capacity",
            "version",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        event = attrs.get("event", getattr(self.instance, "event", None))
        zone = attrs.get("zone", getattr(self.instance, "zone", None))
        start_at = attrs.get("start_at", getattr(self.instance, "start_at", None))
        end_at = attrs.get("end_at", getattr(self.instance, "end_at", None))
        capacity = attrs.get("capacity", getattr(self.instance, "capacity", None))

        if start_at and end_at and end_at <= start_at:
            raise serializers.ValidationError({"end_at": "Shift end time must be after start time."})
        if capacity is not None and capacity < 1:
            raise serializers.ValidationError({"capacity": "Capacity must be at least 1."})
        if event and zone and zone.event_id != event.id:
            raise serializers.ValidationError({"zone": "Selected zone does not belong to the selected event."})
        if event and start_at and end_at:
            if start_at < event.start_at or end_at > event.end_at:
                raise serializers.ValidationError("Shift must be scheduled within the event start and end window.")
        return attrs
