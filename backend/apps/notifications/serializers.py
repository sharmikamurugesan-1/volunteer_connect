from rest_framework import serializers
from .models import Announcement, Notification


class AnnouncementSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True)
    event_title = serializers.CharField(source="event.title", read_only=True)
    zone_name = serializers.CharField(source="zone.name", read_only=True, default=None)

    class Meta:
        model = Announcement
        fields = [
            "id",
            "announcement_code",
            "event",
            "event_title",
            "zone",
            "zone_name",
            "author",
            "author_name",
            "title",
            "body",
            "priority",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "announcement_code", "author", "created_at", "updated_at"]


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id",
            "category",
            "title",
            "message",
            "target_model",
            "target_id",
            "is_read",
            "read_at",
            "created_at",
        ]
        read_only_fields = fields
