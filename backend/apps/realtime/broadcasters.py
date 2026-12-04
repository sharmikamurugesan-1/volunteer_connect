from django.utils import timezone
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer


def _group_send_safe(group_name: str, event_type: str, payload: dict) -> None:
    """Safely dispatch a WebSocket event to a Channels group without breaking DB commits if Redis is down."""
    try:
        channel_layer = get_channel_layer()
        if channel_layer is None:
            return
        async_to_sync(channel_layer.group_send)(
            group_name,
            {
                "type": "broadcast.event",
                "event_type": event_type,
                "server_ts": timezone.now().isoformat(),
                "payload": payload,
            },
        )
    except Exception:
        # Never fail a committed transaction if Redis is temporarily unavailable
        pass


def broadcast_shift_updated(shift) -> None:
    payload = {
        "shift_id": str(shift.id),
        "shift_code": shift.shift_code,
        "event_id": str(shift.event_id),
        "zone_id": str(shift.zone_id),
        "title": shift.title,
        "capacity": shift.capacity,
        "confirmed_count": shift.confirmed_count,
        "vacancies": shift.vacancies,
        "is_over_capacity": shift.is_over_capacity,
        "status": shift.status,
        "version": shift.version,
    }
    _group_send_safe(f"event_{shift.event_id}", "shift.updated", payload)
    _group_send_safe(f"zone_{shift.zone_id}", "shift.updated", payload)


def broadcast_signup_personal(user_id, signup_data: dict) -> None:
    _group_send_safe(f"user_{user_id}", "signup.personal_update", signup_data)


def broadcast_attendance_updated(attendance) -> None:
    shift = attendance.signup.shift
    payload = {
        "attendance_id": str(attendance.id),
        "attendance_code": attendance.attendance_code,
        "shift_id": str(shift.id),
        "zone_id": str(shift.zone_id),
        "status": attendance.status,
        "volunteer_name": attendance.signup.volunteer.user.full_name,
    }
    _group_send_safe(f"zone_{shift.zone_id}", "attendance.updated", payload)
    _group_send_safe(f"event_{shift.event_id}", "attendance.updated", payload)


def broadcast_announcement_created(announcement) -> None:
    payload = {
        "announcement_id": str(announcement.id),
        "announcement_code": announcement.announcement_code,
        "event_id": str(announcement.event_id),
        "zone_id": str(announcement.zone_id) if announcement.zone_id else None,
        "title": announcement.title,
        "priority": announcement.priority,
    }
    if announcement.zone_id:
        _group_send_safe(f"zone_{announcement.zone_id}", "announcement.created", payload)
    else:
        _group_send_safe(f"event_{announcement.event_id}", "announcement.created", payload)


def broadcast_notification_created(user_id, notification_data: dict) -> None:
    _group_send_safe(f"user_{user_id}", "notification.created", notification_data)


def broadcast_audit_created(audit_log) -> None:
    payload = {
        "id": str(audit_log.id),
        "actor_role": audit_log.actor_role,
        "action": audit_log.action,
        "target_model": audit_log.target_model,
        "target_id": audit_log.target_id,
        "result": audit_log.result,
        "created_at": audit_log.created_at.isoformat(),
    }
    _group_send_safe("admin_live_feed", "audit.created", payload)
