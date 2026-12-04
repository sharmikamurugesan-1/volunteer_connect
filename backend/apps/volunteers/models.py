from django.conf import settings
from django.db import models
from apps.core.models import TimeStampedModel, generate_next_code


class Volunteer(TimeStampedModel):
    """Volunteer profile using strictly minimal synthetic data (SRS Section 6 Privacy)."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="volunteer_profile",
    )
    volunteer_code = models.CharField(max_length=20, unique=True, editable=False, db_index=True)
    skills_summary = models.CharField(max_length=300, blank=True, default="")
    availability_notes = models.CharField(max_length=300, blank=True, default="")
    emergency_contact_label = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="Synthetic label only; no personal address or sensitive PII.",
    )

    class Meta:
        ordering = ["volunteer_code"]

    def save(self, *args, **kwargs):
        if not self.volunteer_code:
            self.volunteer_code = generate_next_code(Volunteer, "volunteer_code", "VOL")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.volunteer_code} ({self.user.full_name})"
