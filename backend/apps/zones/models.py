from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from apps.accounts.models import ApprovalStatus, UserRole
from apps.core.models import TimeStampedModel, generate_next_code
from apps.events.models import Event


class Zone(TimeStampedModel):
    """Mandatory SRS Entity: Zone within an Event."""

    zone_code = models.CharField(max_length=20, unique=True, editable=False, db_index=True)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="zones")
    zone_lead = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="led_zones",
    )
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["zone_code"]
        constraints = [
            models.UniqueConstraint(fields=["event", "name"], name="uniq_zone_name_per_event"),
        ]
        indexes = [
            models.Index(fields=["event", "zone_lead"]),
        ]

    def clean(self):
        if self.zone_lead is not None:
            if self.zone_lead.role != UserRole.ZONE_LEAD or self.zone_lead.approval_status != ApprovalStatus.APPROVED:
                raise ValidationError({"zone_lead": "Assigned user must be an approved Zone Lead."})

    def save(self, *args, **kwargs):
        if not self.zone_code:
            self.zone_code = generate_next_code(Zone, "zone_code", "ZON")
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.zone_code} - {self.name}"
