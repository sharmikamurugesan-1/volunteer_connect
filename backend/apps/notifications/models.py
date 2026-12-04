import uuid
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from apps.core.models import TimeStampedModel, generate_next_code
from apps.events.models import Event
from apps.zones.models import Zone


class AnnouncementPriority(models.TextChoices):
    INFO = "INFO", "Info"
    WARNING = "WARNING", "Warning"
    URGENT = "URGENT", "Urgent"


class Announcement(TimeStampedModel):
    """Mandatory SRS Entity: Announcement."""

    announcement_code = models.CharField(max_length=20, unique=True, editable=False, db_index=True)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="announcements")
    zone = models.ForeignKey(Zone, on_delete=models.CASCADE, null=True, blank=True, related_name="announcements")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="announcements")
    title = models.CharField(max_length=200)
    body = models.TextField()
    priority = models.CharField(max_length=20, choices=AnnouncementPriority.choices, default=AnnouncementPriority.INFO)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["event", "-created_at"]),
        ]

    def clean(self):
        if self.zone_id and self.event_id and self.zone.event_id != self.event_id:
            raise ValidationError({"zone": "Zone must belong to the selected event."})

    def save(self, *args, **kwargs):
        if not self.announcement_code:
            self.announcement_code = generate_next_code(Announcement, "announcement_code", "ANN")
        self.full_clean()
        super().save(*args, **kwargs)


class NotificationCategory(models.TextChoices):
    SCHEDULE_CHANGE = "SCHEDULE_CHANGE", "Schedule Change"
    CAPACITY_ALERT = "CAPACITY_ALERT", "Capacity Alert"
    SIGNUP_UPDATE = "SIGNUP_UPDATE", "Signup Update"
    ROLE_APPROVAL = "ROLE_APPROVAL", "Role Approval"
    ANNOUNCEMENT = "ANNOUNCEMENT", "Announcement"


class Notification(models.Model):
    """Supporting model for per-user schedule/announcement notifications."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    category = models.CharField(max_length=30, choices=NotificationCategory.choices)
    title = models.CharField(max_length=200)
    message = models.TextField()
    target_model = models.CharField(max_length=60, blank=True, default="")
    target_id = models.CharField(max_length=120, blank=True, default="")
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient", "is_read", "-created_at"]),
        ]
