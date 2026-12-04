from .models import AuditLog


def record_audit(
    *,
    actor,
    actor_role: str,
    action: str,
    target_model: str,
    target_id: str,
    old_state: dict | None,
    new_state: dict | None,
    result: str,
    reason: str = "",
) -> AuditLog:
    """Create an immutable AuditLog entry."""
    return AuditLog.objects.create(
        actor=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
        actor_role=actor_role,
        action=action,
        target_model=target_model,
        target_id=str(target_id),
        old_state=old_state,
        new_state=new_state,
        result=result,
        reason=reason,
    )
