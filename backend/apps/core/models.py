import uuid
from django.db import models


class TimeStampedModel(models.Model):
    """Abstract base model with UUID primary key and audit timestamps."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


def generate_next_code(model_cls, code_field: str, prefix: str) -> str:
    """Generate a predictable sequential code like EVT-0001."""
    latest = (
        model_cls.objects.filter(**{f"{code_field}__startswith": f"{prefix}-"})
        .order_by(f"-{code_field}")
        .values_list(code_field, flat=True)
        .first()
    )
    if not latest:
        return f"{prefix}-0001"
    try:
        num = int(latest.split("-")[-1]) + 1
    except (ValueError, IndexError):
        num = model_cls.objects.count() + 1
    return f"{prefix}-{num:04d}"
