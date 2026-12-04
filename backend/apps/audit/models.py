import uuid
from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    """Immutable append-only audit ledger (FR-07)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_logs",
    )
    actor_role = models.CharField(max_length=30)
    action = models.CharField(max_length=60, db_index=True)
    target_model = models.CharField(max_length=60, db_index=True)
    target_id = models.CharField(max_length=120, db_index=True)
    old_state = models.JSONField(null=True, blank=True)
    new_state = models.JSONField(null=True, blank=True)
    result = models.CharField(max_length=40, db_index=True)
    reason = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["target_model", "target_id", "-created_at"]),
            models.Index(fields=["actor", "-created_at"]),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise PermissionError("AuditLog records are immutable and cannot be modified.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise PermissionError("AuditLog records are immutable and cannot be deleted.")

    def __str__(self) -> str:
        return f"[{self.created_at}] {self.actor_role} {self.action} {self.target_model}:{self.target_id} -> {self.result}"
