import hashlib
import json
from datetime import timedelta
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from apps.accounts.models import ApprovalStatus, UserRole
from apps.attendance.models import Attendance
from apps.audit.services import record_audit
from apps.notifications.models import Notification, NotificationCategory
from apps.realtime.broadcasters import (
    broadcast_audit_created,
    broadcast_notification_created,
    broadcast_shift_updated,
    broadcast_signup_personal,
)
from apps.scheduling.models import Shift, ShiftStatus
from apps.volunteers.models import Volunteer
from .models import IdempotencyRecord, Signup, SignupStatus


class SchedulingError(Exception):
    """Structured business-rule rejection for scheduling operations."""

    def __init__(self, code: str, message: str, status_code: int = 409, details: dict | None = None, audit_meta: dict | None = None):
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details or {}
        self.audit_meta = audit_meta
        super().__init__(message)


def _hash_payload(payload: dict) -> str:
    raw = json.dumps(payload, sort_keys=True, default=str).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _save_idempotency(user, key: str, path: str, req_hash: str, status_code: int, body: dict) -> None:
    if not key:
        return
    clean_body = json.loads(json.dumps(body, default=str))
    IdempotencyRecord.objects.update_or_create(
        user=user,
        key=key,
        request_path=path,
        defaults={
            "request_hash": req_hash,
            "response_status": status_code,
            "response_body": clean_body,
            "expires_at": timezone.now() + timedelta(hours=24),
        },
    )


def _check_idempotency(user, key: str, path: str, req_hash: str) -> tuple[int, dict] | None:
    if not key:
        return None
    existing = IdempotencyRecord.objects.filter(
        user=user, key=key, request_path=path, expires_at__gt=timezone.now()
    ).first()
    if not existing:
        return None
    if existing.request_hash != req_hash:
        raise SchedulingError(
            "IDEMPOTENCY_KEY_CONFLICT",
            "Idempotency-Key was already used with a different request payload.",
            status_code=409,
        )
    return existing.response_status, existing.response_body


def create_signup(*, user, shift_id, idempotency_key: str = "", request_path: str = "/api/v1/signups/", serializer_cls=None) -> tuple[int, dict]:
    """Concurrency-safe, idempotent, overlap-checked shift signup (persists rejection audits outside atomic rollback)."""
    try:
        return _create_signup_atomic(
            user=user,
            shift_id=shift_id,
            idempotency_key=idempotency_key,
            request_path=request_path,
            serializer_cls=serializer_cls,
        )
    except SchedulingError as exc:
        if exc.audit_meta:
            audit = record_audit(actor=user, actor_role=user.role, **exc.audit_meta)
            broadcast_audit_created(audit)
        raise


@transaction.atomic
def _create_signup_atomic(*, user, shift_id, idempotency_key: str = "", request_path: str = "/api/v1/signups/", serializer_cls=None) -> tuple[int, dict]:
    req_hash = _hash_payload({"shift_id": str(shift_id)})
    replay = _check_idempotency(user, idempotency_key, request_path, req_hash)
    if replay is not None:
        return replay

    if user.role != UserRole.VOLUNTEER or not user.is_active or user.approval_status != ApprovalStatus.APPROVED:
        raise SchedulingError(
            "SIGNUP_NOT_ALLOWED",
            "Only active, approved Volunteers can sign up for shifts.",
            status_code=403,
        )

    volunteer, _ = Volunteer.objects.get_or_create(user=user)
    # Canonical lock order: Volunteer -> Shift
    volunteer = Volunteer.objects.select_for_update().get(pk=volunteer.pk)
    shift = get_object_or_404(Shift.objects.select_for_update(), pk=shift_id)

    if shift.status != ShiftStatus.PUBLISHED:
        raise SchedulingError(
            "INVALID_SHIFT_STATE",
            "This shift is not currently open for registration.",
            status_code=409,
            audit_meta={
                "action": "SIGNUP_REJECTED",
                "target_model": "Shift",
                "target_id": str(shift.id),
                "old_state": {"status": shift.status},
                "new_state": None,
                "result": "REJECTED_INVALID_STATE",
                "reason": "Shift is not published.",
            },
        )

    # Lock active signups for this volunteer to prevent concurrent overlap races
    active_signups = list(
        Signup.objects.select_for_update()
        .select_related("shift")
        .filter(volunteer=volunteer, status=SignupStatus.CONFIRMED)
    )

    # 1. Duplicate active signup check
    for existing in active_signups:
        if existing.shift_id == shift.id:
            raise SchedulingError(
                "DUPLICATE_SIGNUP",
                f"You are already confirmed for shift {shift.shift_code}.",
                status_code=409,
                details={"shift_code": shift.shift_code},
                audit_meta={
                    "action": "SIGNUP_REJECTED",
                    "target_model": "Shift",
                    "target_id": str(shift.id),
                    "old_state": None,
                    "new_state": {"shift_code": shift.shift_code},
                    "result": "REJECTED_DUPLICATE",
                    "reason": "Volunteer already confirmed on this shift.",
                },
            )

    # 2. Overlapping shift check
    for existing in active_signups:
        other = existing.shift
        if other.start_at < shift.end_at and other.end_at > shift.start_at:
            raise SchedulingError(
                "OVERLAPPING_SHIFT",
                f"Shift {shift.shift_code} overlaps with your confirmed shift {other.shift_code} ({other.title}).",
                status_code=409,
                details={"conflicting_shift_id": str(other.id), "conflicting_shift_code": other.shift_code},
                audit_meta={
                    "action": "SIGNUP_REJECTED",
                    "target_model": "Shift",
                    "target_id": str(shift.id),
                    "old_state": None,
                    "new_state": {"conflicting_shift_code": other.shift_code},
                    "result": "REJECTED_OVERLAP",
                    "reason": f"Overlaps with {other.shift_code}.",
                },
            )

    # 3. Capacity check
    if shift.confirmed_count >= shift.capacity:
        raise SchedulingError(
            "SHIFT_FULL",
            f"Shift {shift.shift_code} has reached full capacity ({shift.capacity}/{shift.capacity}).",
            status_code=409,
            details={"shift_code": shift.shift_code, "capacity": shift.capacity},
            audit_meta={
                "action": "SIGNUP_REJECTED",
                "target_model": "Shift",
                "target_id": str(shift.id),
                "old_state": {"confirmed_count": shift.confirmed_count, "capacity": shift.capacity},
                "new_state": None,
                "result": "REJECTED_CAPACITY",
                "reason": "Shift capacity is full.",
            },
        )

    # 4. Commit Signup + Attendance + Increment Shift Counter
    signup = Signup.objects.create(
        shift=shift,
        volunteer=volunteer,
        status=SignupStatus.CONFIRMED,
        idempotency_key=idempotency_key,
    )
    Attendance.objects.get_or_create(signup=signup)

    old_confirmed = shift.confirmed_count
    shift.confirmed_count += 1
    shift.version += 1
    shift.is_over_capacity = shift.confirmed_count > shift.capacity
    shift.save(update_fields=["confirmed_count", "version", "is_over_capacity", "updated_at"])

    audit = record_audit(
        actor=user,
        actor_role=user.role,
        action="SIGNUP_CREATED",
        target_model="Signup",
        target_id=str(signup.id),
        old_state={"confirmed_count": old_confirmed},
        new_state={"signup_code": signup.signup_code, "shift_code": shift.shift_code, "confirmed_count": shift.confirmed_count},
        result="SUCCESS",
    )

    notif = Notification.objects.create(
        recipient=user,
        category=NotificationCategory.SIGNUP_UPDATE,
        title=f"Confirmed: {shift.title}",
        message=f"You are confirmed for {shift.shift_code} ({shift.zone.name}).",
        target_model="Signup",
        target_id=str(signup.id),
    )

    data = serializer_cls(signup).data if serializer_cls else {"id": str(signup.id), "signup_code": signup.signup_code}
    _save_idempotency(user, idempotency_key, request_path, req_hash, 201, data)

    transaction.on_commit(lambda: broadcast_shift_updated(shift))
    transaction.on_commit(lambda: broadcast_signup_personal(user.id, data))
    transaction.on_commit(
        lambda: broadcast_notification_created(
            user.id, {"id": str(notif.id), "title": notif.title, "category": notif.category}
        )
    )
    transaction.on_commit(lambda: broadcast_audit_created(audit))

    return 201, data


@transaction.atomic
def withdraw_signup(*, user, signup_id, idempotency_key: str = "", request_path: str = "", serializer_cls=None) -> tuple[int, dict]:
    """Concurrency-safe, idempotent signup withdrawal."""
    req_hash = _hash_payload({"signup_id": str(signup_id), "action": "withdraw"})
    replay = _check_idempotency(user, idempotency_key, request_path, req_hash)
    if replay is not None:
        return replay

    signup = get_object_or_404(
        Signup.objects.select_for_update().select_related("shift", "shift__event", "shift__zone", "volunteer__user"),
        pk=signup_id,
    )

    is_owner = signup.volunteer.user_id == user.id
    is_org = user.role == UserRole.ORGANIZER and signup.shift.event.organizer_id == user.id
    if not (is_owner or is_org or user.role == UserRole.ADMINISTRATOR):
        raise SchedulingError("FORBIDDEN", "You are not authorized to withdraw this signup.", status_code=403)

    if signup.status != SignupStatus.CONFIRMED:
        raise SchedulingError("INVALID_STATE", "Only confirmed signups can be withdrawn.", status_code=409)

    shift = Shift.objects.select_for_update().get(pk=signup.shift_id)
    signup.status = SignupStatus.WITHDRAWN
    signup.withdrawn_at = timezone.now()
    signup.save(update_fields=["status", "withdrawn_at", "updated_at"])

    if shift.confirmed_count > 0:
        shift.confirmed_count -= 1
    shift.version += 1
    shift.is_over_capacity = shift.confirmed_count > shift.capacity
    shift.save(update_fields=["confirmed_count", "version", "is_over_capacity", "updated_at"])

    audit = record_audit(
        actor=user,
        actor_role=user.role,
        action="SIGNUP_WITHDRAWN",
        target_model="Signup",
        target_id=str(signup.id),
        old_state={"status": SignupStatus.CONFIRMED},
        new_state={"status": SignupStatus.WITHDRAWN, "confirmed_count": shift.confirmed_count},
        result="SUCCESS",
    )

    data = serializer_cls(signup).data if serializer_cls else {"id": str(signup.id), "status": signup.status}
    _save_idempotency(user, idempotency_key, request_path, req_hash, 200, data)

    transaction.on_commit(lambda: broadcast_shift_updated(shift))
    transaction.on_commit(lambda: broadcast_signup_personal(signup.volunteer.user_id, data))
    transaction.on_commit(lambda: broadcast_audit_created(audit))

    return 200, data


def check_shift_conflicts(*, user, shift_id) -> dict:
    """Check whether a volunteer would hit duplicate/overlap/capacity rules on a shift."""
    shift = get_object_or_404(Shift, pk=shift_id)
    result = {
        "shift_id": str(shift.id),
        "shift_code": shift.shift_code,
        "vacancies": shift.vacancies,
        "is_full": shift.confirmed_count >= shift.capacity,
        "is_duplicate": False,
        "has_overlap": False,
        "conflicting_shift_code": None,
        "can_signup": True,
    }
    if not hasattr(user, "volunteer_profile"):
        return result

    confirmed = Signup.objects.select_related("shift").filter(
        volunteer=user.volunteer_profile, status=SignupStatus.CONFIRMED
    )
    for sgn in confirmed:
        if sgn.shift_id == shift.id:
            result["is_duplicate"] = True
            result["can_signup"] = False
        elif sgn.shift.start_at < shift.end_at and sgn.shift.end_at > shift.start_at:
            result["has_overlap"] = True
            result["conflicting_shift_code"] = sgn.shift.shift_code
            result["can_signup"] = False

    if result["is_full"] or shift.status != ShiftStatus.PUBLISHED:
        result["can_signup"] = False
    return result
