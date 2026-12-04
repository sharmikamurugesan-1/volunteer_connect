from django.db import transaction
from apps.audit.services import record_audit
from apps.notifications.models import Notification, NotificationCategory
from apps.realtime.broadcasters import (
    broadcast_audit_created,
    broadcast_notification_created,
    broadcast_shift_updated,
)
from apps.signups.models import Signup, SignupStatus
from apps.signups.services import SchedulingError
from .models import Shift


@transaction.atomic
def update_shift_safely(*, user, shift: Shift, validated_data: dict) -> Shift:
    """
    Update shift fields with CP-5 Capacity Reduction & Schedule Change Notification policy:
    - Preserves existing confirmed signups if capacity < confirmed_count.
    - Marks shift.is_over_capacity = True and blocks new signups.
    - Records AuditLog and notifies Organizer, Zone Lead, and confirmed Volunteers.
    """
    locked = Shift.objects.select_for_update().select_related("event", "zone", "zone__zone_lead").get(pk=shift.pk)

    new_capacity = validated_data.get("capacity", locked.capacity)
    if new_capacity < 1:
        raise SchedulingError(
            "CAPACITY_REDUCTION_REJECTED",
            "Shift capacity cannot be reduced below 1.",
            status_code=400,
        )

    old_state = {
        "capacity": locked.capacity,
        "status": locked.status,
        "start_at": locked.start_at.isoformat(),
        "end_at": locked.end_at.isoformat(),
        "is_over_capacity": locked.is_over_capacity,
    }

    for field, val in validated_data.items():
        setattr(locked, field, val)

    locked.is_over_capacity = locked.confirmed_count > locked.capacity
    locked.version += 1
    locked.save()

    new_state = {
        "capacity": locked.capacity,
        "status": locked.status,
        "start_at": locked.start_at.isoformat(),
        "end_at": locked.end_at.isoformat(),
        "is_over_capacity": locked.is_over_capacity,
    }

    capacity_reduced = new_capacity < old_state["capacity"]
    schedule_changed = (
        old_state["start_at"] != new_state["start_at"]
        or old_state["end_at"] != new_state["end_at"]
        or old_state["status"] != new_state["status"]
    )

    action_name = "SHIFT_CAPACITY_REDUCED" if capacity_reduced else "SHIFT_UPDATED"
    audit = record_audit(
        actor=user,
        actor_role=user.role,
        action=action_name,
        target_model="Shift",
        target_id=str(locked.id),
        old_state=old_state,
        new_state=new_state,
        result="SUCCESS",
        reason="CP-5 over-capacity flag active; existing signups preserved." if locked.is_over_capacity else "",
    )

    # Notify affected participants when capacity is reduced below confirmed_count or schedule changes
    if capacity_reduced or schedule_changed:
        recipients = {locked.event.organizer}
        if locked.zone.zone_lead:
            recipients.add(locked.zone.zone_lead)
        confirmed_users = [
            s.volunteer.user
            for s in Signup.objects.select_related("volunteer__user").filter(
                shift=locked, status=SignupStatus.CONFIRMED
            )
        ]
        recipients.update(confirmed_users)

        category = NotificationCategory.CAPACITY_ALERT if capacity_reduced else NotificationCategory.SCHEDULE_CHANGE
        title = (
            f"Capacity Alert: {locked.shift_code} ({locked.confirmed_count}/{locked.capacity})"
            if capacity_reduced
            else f"Schedule Update: {locked.shift_code}"
        )
        msg = (
            f"Shift '{locked.title}' capacity updated from {old_state['capacity']} to {locked.capacity}. "
            + ("Shift is now over capacity; existing registrations are preserved." if locked.is_over_capacity else "")
            if capacity_reduced
            else f"Shift '{locked.title}' schedule or status changed to {locked.status}."
        )

        for recipient in recipients:
            notif = Notification.objects.create(
                recipient=recipient,
                category=category,
                title=title,
                message=msg.strip(),
                target_model="Shift",
                target_id=str(locked.id),
            )
            transaction.on_commit(
                lambda r_id=recipient.id, n_id=str(notif.id), t=notif.title, c=notif.category: broadcast_notification_created(
                    r_id, {"id": n_id, "title": t, "category": c}
                )
            )

    transaction.on_commit(lambda: broadcast_shift_updated(locked))
    transaction.on_commit(lambda: broadcast_audit_created(audit))
    return locked
