import uuid
from django.conf import settings
from django.db import models
from apps.core.models import TimeStampedModel, generate_next_code
from apps.signups.models import Signup


class AttendanceStatus(models.TextChoices):
    EXPECTED = "EXPECTED", "Expected"
    CHECKED_IN = "CHECKED_IN", "Checked In"
    COMPLETED = "COMPLETED", "Completed"
    NO_SHOW = "NO_SHOW", "No Show"


class Attendance(TimeStampedModel):
    """Mandatory SRS Entity: Attendance linked to a Signup, with Smart QR support."""

    attendance_code = models.CharField(max_length=20, unique=True, editable=False, db_index=True)
    signup = models.OneToOneField(Signup, on_delete=models.CASCADE, related_name="attendance")
    qr_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    status = models.CharField(max_length=20, choices=AttendanceStatus.choices, default=AttendanceStatus.EXPECTED)
    is_late = models.BooleanField(default=False)
    checked_in_at = models.DateTimeField(null=True, blank=True)
    checked_out_at = models.DateTimeField(null=True, blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recorded_attendances",
    )
    notes = models.TextField(blank=True, default="")
    correction_reason = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.attendance_code:
            self.attendance_code = generate_next_code(Attendance, "attendance_code", "ATT")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.attendance_code} ({self.status})"
