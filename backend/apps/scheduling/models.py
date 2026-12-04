from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q
from apps.core.models import TimeStampedModel, generate_next_code
from apps.events.models import Event
from apps.zones.models import Zone


class ShiftStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    PUBLISHED = "PUBLISHED", "Published"
    CANCELLED = "CANCELLED", "Cancelled"
    COMPLETED = "COMPLETED", "Completed"


class Shift(TimeStampedModel):
    """Mandatory SRS Entity: Shift within a Zone & Event."""

    shift_code = models.CharField(max_length=20, unique=True, editable=False, db_index=True)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="shifts")
    zone = models.ForeignKey(Zone, on_delete=models.CASCADE, related_name="shifts")
    title = models.CharField(max_length=200)
    start_at = models.DateTimeField()
    end_at = models.DateTimeField()
    capacity = models.PositiveIntegerField(default=1)
    confirmed_count = models.PositiveIntegerField(default=0)
    is_over_capacity = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=ShiftStatus.choices, default=ShiftStatus.DRAFT)
    version = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["start_at"]
        indexes = [
            models.Index(fields=["event", "status", "start_at"]),
            models.Index(fields=["zone", "start_at"]),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(end_at__gt=F("start_at")), name="shift_end_after_start"),
            models.CheckConstraint(condition=Q(capacity__gte=1), name="shift_capacity_gte_1"),
            models.CheckConstraint(condition=Q(confirmed_count__gte=0), name="shift_confirmed_gte_0"),
        ]

    @property
    def vacancies(self) -> int:
        return max(0, self.capacity - self.confirmed_count)

    def clean(self):
        if self.start_at and self.end_at and self.end_at <= self.start_at:
            raise ValidationError({"end_at": "Shift end time must be after start time."})
        if self.capacity is not None and self.capacity < 1:
            raise ValidationError({"capacity": "Shift capacity must be at least 1."})
        if self.zone_id and self.event_id and self.zone.event_id != self.event_id:
            raise ValidationError({"zone": "Selected zone does not belong to the selected event."})
        if self.event_id and self.start_at and self.end_at:
            if self.start_at < self.event.start_at or self.end_at > self.event.end_at:
                raise ValidationError("Shift time window must fall within the parent event schedule.")

    def save(self, *args, **kwargs):
        if not self.shift_code:
            self.shift_code = generate_next_code(Shift, "shift_code", "SHF")
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.shift_code} - {self.title}"
