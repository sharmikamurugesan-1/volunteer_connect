from django.conf import settings
from django.db import models
from django.db.models import Q
from apps.core.models import TimeStampedModel, generate_next_code
from apps.scheduling.models import Shift
from apps.volunteers.models import Volunteer


class SignupStatus(models.TextChoices):
    CONFIRMED = "CONFIRMED", "Confirmed"
    WITHDRAWN = "WITHDRAWN", "Withdrawn"
    REJECTED = "REJECTED", "Rejected"
    CANCELLED = "CANCELLED", "Cancelled"


class Signup(TimeStampedModel):
    """Mandatory SRS Entity: Signup linking Volunteer and Shift."""

    signup_code = models.CharField(max_length=20, unique=True, editable=False, db_index=True)
    shift = models.ForeignKey(Shift, on_delete=models.CASCADE, related_name="signups")
    volunteer = models.ForeignKey(Volunteer, on_delete=models.CASCADE, related_name="signups")
    status = models.CharField(max_length=20, choices=SignupStatus.choices, default=SignupStatus.CONFIRMED)
    idempotency_key = models.CharField(max_length=120, blank=True, default="", db_index=True)
    signed_up_at = models.DateTimeField(auto_now_add=True)
    withdrawn_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-signed_up_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["volunteer", "shift"],
                condition=Q(status=SignupStatus.CONFIRMED),
                name="uniq_active_volunteer_shift",
            ),
        ]
        indexes = [
            models.Index(fields=["volunteer", "status"]),
            models.Index(fields=["shift", "status"]),
        ]

    def save(self, *args, **kwargs):
        if not self.signup_code:
            self.signup_code = generate_next_code(Signup, "signup_code", "SGN")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.signup_code} ({self.volunteer.volunteer_code} -> {self.shift.shift_code})"


class IdempotencyRecord(TimeStampedModel):
    """Supporting model for FR-05 idempotent mutation handling."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="idempotency_records")
    key = models.CharField(max_length=120)
    request_path = models.CharField(max_length=255)
    request_hash = models.CharField(max_length=64)
    response_status = models.PositiveIntegerField()
    response_body = models.JSONField()
    expires_at = models.DateTimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "key", "request_path"], name="uniq_idempotency_key_per_user_path"),
        ]


class WaitlistStatus(models.TextChoices):
    WAITING = "WAITING", "Waiting"
    PROMOTED = "PROMOTED", "Promoted"
    CANCELLED = "CANCELLED", "Cancelled"


class WaitlistEntry(TimeStampedModel):
    """Waitlist queue for full shifts."""

    shift = models.ForeignKey(Shift, on_delete=models.CASCADE, related_name="waitlist_entries")
    volunteer = models.ForeignKey(Volunteer, on_delete=models.CASCADE, related_name="waitlist_entries")
    status = models.CharField(max_length=20, choices=WaitlistStatus.choices, default=WaitlistStatus.WAITING)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["shift", "volunteer"],
                condition=Q(status=WaitlistStatus.WAITING),
                name="uniq_active_waitlist_per_shift",
            ),
        ]


class SwapStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    APPROVED = "APPROVED", "Approved"
    REJECTED = "REJECTED", "Rejected"
    CANCELLED = "CANCELLED", "Cancelled"


class ShiftSwapRequest(TimeStampedModel):
    """Volunteer request to swap a confirmed signup to a target shift."""

    signup = models.ForeignKey(Signup, on_delete=models.CASCADE, related_name="swap_requests")
    requested_by = models.ForeignKey(Volunteer, on_delete=models.CASCADE, related_name="swap_requests")
    target_shift = models.ForeignKey(Shift, on_delete=models.CASCADE, related_name="incoming_swap_requests")
    status = models.CharField(max_length=20, choices=SwapStatus.choices, default=SwapStatus.PENDING)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_swaps",
    )
    reason = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
