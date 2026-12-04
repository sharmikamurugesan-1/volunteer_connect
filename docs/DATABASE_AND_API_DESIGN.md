# Database & REST API Design

**Project:** `VolunteerConnect - Live Shift Planner`  
**Backend Stack:** Python + Django + Django REST Framework + PostgreSQL + `drf-spectacular` (OpenAPI 3)  

---

## 1. Database Models, Constraints & Indexes

### 1.1 Constraints & Validation Matrix
| Model | Database Constraints (`Meta.constraints`) | Validation Rules (`clean()` / Serializers) | Key Indexes |
| :--- | :--- | :--- | :--- |
| `User` | `UniqueConstraint(fields=['email'])` | Valid email; role in `{VOLUNTEER, ORGANIZER, ZONE_LEAD, ADMIN}`; password hashed via Django `AUTH_PASSWORD_VALIDATORS`. | `(role, approval_status)`, `(user_code)` |
| `Volunteer` | `UniqueConstraint(fields=['user'])` | No sensitive PII (Aadhaar, health, financial, home address). | `(volunteer_code)` |
| `Event` | `CheckConstraint(end_at > start_at)` | `end_at > start_at`; only `ORGANIZER`/`ADMIN` can publish. | `(status, start_at)`, `(organizer_id)` |
| `Zone` | `UniqueConstraint(fields=['event', 'name'])` | `zone_lead` (if set) must have role `ZONE_LEAD` and `approval_status='APPROVED'`. | `(event_id, zone_lead_id)` |
| `Shift` | `CheckConstraint(end_at > start_at)`, `CheckConstraint(capacity >= 1)`, `CheckConstraint(confirmed_count >= 0)` | `start_at >= event.start_at` and `end_at <= event.end_at`; `zone.event_id == event_id`. | `(event_id, status, start_at)`, `(zone_id, start_at)` |
| `Signup` | `UniqueConstraint(fields=['volunteer', 'shift'], condition=Q(status='CONFIRMED'), name='uniq_active_volunteer_shift')` | Volunteer must be `APPROVED`; Shift must be `PUBLISHED`; no time overlap with other `CONFIRMED` signups; `confirmed_count < capacity`. | `(volunteer_id, status)`, `(shift_id, status)` |
| `Attendance` | `UniqueConstraint(fields=['signup'])` | Only created/updated for `Signup(status='CONFIRMED')`; `checked_out_at >= checked_in_at` when both present. | `(status)`, `(signup_id)` |
| `Announcement` | — | If `zone_id` is set, `zone.event_id == event_id`. | `(event_id, created_at DESC)` |
| `Notification` | — | Immutable content; only `is_read` and `read_at` mutable by recipient. | `(recipient_id, is_read, created_at DESC)` |
| `AuditLog` | Append-only (enforced in model `save()`/`delete()` override + permissions) | Must record `actor`, `action`, `target_model`, `target_id`, `old_state`, `new_state`, `result`, `created_at`. | `(target_model, target_id, created_at DESC)`, `(actor_id, created_at DESC)` |

### 1.2 Concurrency Control, Record Locking & Capacity Reduction
To satisfy **FR-03**, **FR-05**, and **SRS Section 6 (Consistency)**, all signup and capacity mutations execute inside `django.db.transaction.atomic()`:

1. **Simultaneous Last-Seat Signup Protection:**
   - Lock the target `Shift` row first with `Shift.objects.select_for_update().get(pk=shift_id)`.
   - Lock the requesting `Volunteer`'s active `Signup` rows with `Signup.objects.select_for_update().filter(volunteer=volunteer, status='CONFIRMED').select_related('shift')`.
   - Note on Deadlock Prevention: Always acquire locks in canonical order: `Volunteer` -> `Shift` (or `Shift` -> `Signup` consistently across all services). Specifically, lock `Volunteer` row first (`Volunteer.objects.select_for_update().get(pk=volunteer_id)`), then `Shift` row (`Shift.objects.select_for_update().get(pk=shift_id)`).
   - Check overlap: `existing.shift.start_at < target_shift.end_at and existing.shift.end_at > target_shift.start_at`. If true -> record `AuditLog(result='REJECTED_OVERLAP')` and return `409 Conflict`.
   - Check capacity: `if target_shift.confirmed_count >= target_shift.capacity:` -> record `AuditLog(result='REJECTED_CAPACITY')` and return `409 Conflict`.
   - Create `Signup(status='CONFIRMED')`, create `Attendance(status='EXPECTED')`, increment `target_shift.confirmed_count = F('confirmed_count') + 1` (or exact recompute), increment `version`, write `AuditLog(result='SUCCESS')`, and schedule `transaction.on_commit(...)` to dispatch WebSocket broadcasts & notifications.

2. **Idempotency (`FR-05`):**
   - Mutation endpoints (`POST /api/v1/signups/`, `POST /api/v1/signups/{id}/withdraw/`) accept an `Idempotency-Key` header.
   - Inside the transaction, check `IdempotencyRecord(user=request.user, key=key, request_path=path)`. If found with matching `request_hash`, return the stored `response_status` and `response_body` without re-executing.

3. **Safe Capacity Reduction (CP-5 Scenario):**
   - When `PATCH /api/v1/shifts/{id}/` reduces `capacity` to `new_capacity`:
     - Lock `Shift` with `select_for_update()`.
     - Reject if `new_capacity < 1` (`400 Bad Request`).
     - If `new_capacity < shift.confirmed_count`:
       - Set `shift.capacity = new_capacity` and `shift.is_over_capacity = True`.
       - **Do not** silently delete existing `CONFIRMED` signups.
       - Block all new signups (`confirmed_count >= capacity` check naturally rejects new signups).
       - Write `AuditLog` preserving full history (`old_state`, `new_state`).
       - Create high-priority `Notification` records for the Organizer, Zone Lead, and confirmed Volunteers, and broadcast `shift.updated` over WebSockets.

---

## 2. REST API Architecture (`/api/v1/`)

All endpoints use JSON (`application/json`), session/JWT authentication with CSRF protection for cookie-based sessions, and return standardized error envelopes:
```json
{
  "error": {
    "code": "SHIFT_OVERLAP_CONFLICT",
    "message": "You are already confirmed for an overlapping shift (SHF-0002).",
    "details": { "conflicting_shift_id": "..." }
  }
}
```

### 2.1 Authentication & Profile
| Method | Endpoint | Role | Request | Response | Validation & Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register/` | Public | `{email, full_name, password, requested_role}` | `201`: `{user, volunteer_profile}` | Rejects `ADMIN` self-registration (`403`); validates password strength (`400`). |
| `POST` | `/api/v1/auth/login/` | Public | `{email, password}` | `200`: `{user, redirect_portal}` | `401` invalid credentials; `403` suspended account. |
| `POST` | `/api/v1/auth/logout/` | Authenticated | `{}` | `204 No Content` | Invalidates session. |
| `GET` | `/api/v1/auth/me/` | Authenticated | — | `200`: `{user, volunteer_profile, unread_notifications}` | `401` if unauthenticated. |

### 2.2 Events & Zones
| Method | Endpoint | Role | Request | Response | Validation & Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/events/` | Public (Published only) / Auth (scoped) | Query: `?search=&status=&date_from=&date_to=&has_vacancies=` | `200`: Paginated `Event[]` | Server-side filtering (`FR-06`). |
| `POST` | `/api/v1/events/` | `ORGANIZER`, `ADMIN` | `{title, description, location_name, start_at, end_at}` | `201`: `Event` | `end_at > start_at` (`400`). |
| `GET` | `/api/v1/events/{id}/` | Public (if Published) / Auth | — | `200`: `Event` + `zones[]` | `404` if not found or draft hidden. |
| `PATCH` | `/api/v1/events/{id}/` | Owner `ORGANIZER`, `ADMIN` | Partial `Event` fields / `status` | `200`: `Event` | `403` if not owner; writes `AuditLog`. |
| `DELETE` | `/api/v1/events/{id}/` | Owner `ORGANIZER`, `ADMIN` | — | `204` or `409` | `409` if active confirmed signups exist (must cancel instead). |
| `GET/POST` | `/api/v1/zones/` | Auth (`POST`: `ORGANIZER`, `ADMIN`) | `{event, name, description, zone_lead}` | `200`/`201`: `Zone` | Unique `(event, name)`; `zone_lead` role check (`400`). |
| `PATCH/DELETE` | `/api/v1/zones/{id}/` | Owner `ORGANIZER`, `ADMIN` | Partial `Zone` | `200`/`204` | `403` if not event owner. |

### 2.3 Shifts
| Method | Endpoint | Role | Request | Response | Validation & Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/shifts/` | Public (`PUBLISHED` only) / Auth | `?event=&zone=&status=&search=&available_only=true&date=` | `200`: Paginated `Shift[]` (includes `vacancies`, `is_over_capacity`) | Server-side search/filter (`FR-06`). |
| `POST` | `/api/v1/shifts/` | Owner `ORGANIZER`, `ADMIN` | `{event, zone, title, start_at, end_at, capacity, status}` | `201`: `Shift` | `capacity >= 1`; within event window; writes `AuditLog` + WS broadcast. |
| `PATCH` | `/api/v1/shifts/{id}/` | Owner `ORGANIZER`, `ADMIN` | `{title?, start_at?, end_at?, capacity?, status?}` | `200`: `Shift` | Handles capacity reduction safely (CP-5); notifies confirmed volunteers on time/status/capacity change. |

### 2.4 Volunteers & Admin Role Governance
| Method | Endpoint | Role | Request | Response | Validation & Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/volunteers/` | `ORGANIZER`, `ZONE_LEAD` (scoped), `ADMIN` | `?search=&approval_status=` | `200`: Paginated `Volunteer[]` | Volunteers can only `GET/PATCH` `/api/v1/volunteers/me/`. |
| `GET/PATCH` | `/api/v1/volunteers/me/` | `VOLUNTEER` | `{skills_summary, availability_notes}` | `200`: `Volunteer` | Cannot modify `approval_status` or `role` (`403`). |
| `POST` | `/api/v1/admin/users/{id}/approve-role/` | `ADMIN` | `{role, approval_status, reason}` | `200`: `User` | Writes `AuditLog` + sends `Notification`. |

### 2.5 Signups (Concurrency-Critical)
| Method | Endpoint | Role | Request | Response | Validation & Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/signups/` | Auth (scoped by role) | `?shift=&status=&event=` | `200`: Paginated `Signup[]` | Volunteers see own; Zone Leads see assigned zones; Organizers see owned events. |
| `POST` | `/api/v1/signups/` | `VOLUNTEER` (approved) | Header: `Idempotency-Key`; Body: `{shift_id}` | `201`: `Signup` | `403` unapproved; `409` duplicate/overlap/full capacity; `AuditLog` + WS broadcast. |
| `POST` | `/api/v1/signups/{id}/withdraw/` | Owner `VOLUNTEER`, `ORGANIZER`, `ADMIN` | Header: `Idempotency-Key` | `200`: `Signup(WITHDRAWN)` | Atomic decrement of `confirmed_count`, clears `is_over_capacity` if `<= capacity`, `AuditLog` + WS broadcast. |

### 2.6 Attendance, Announcements, Notifications, Audit & Analytics
| Method | Endpoint | Role | Request / Query | Response | Validation & Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/attendance/` | Auth (scoped) | `?shift=&zone=&status=` | `200`: `Attendance[]` | Scoped to own/zone/event/all. |
| `PATCH` | `/api/v1/attendance/{id}/` | `ZONE_LEAD` (assigned zone), `ORGANIZER` (owned event), `ADMIN` | `{status, notes?}` | `200`: `Attendance` | Validates transition; sets timestamps; writes `AuditLog` + WS broadcast. |
| `GET/POST` | `/api/v1/announcements/` | `GET`: Auth; `POST`: `ORGANIZER`, `ZONE_LEAD`, `ADMIN` | `{event, zone?, title, body, priority}` | `200`/`201`: `Announcement` | `ZONE_LEAD` restricted to assigned `zone`; creates `Notification`s + WS push. |
| `GET` | `/api/v1/notifications/` | Authenticated (own) | `?is_read=false` | `200`: `Notification[]` | Strictly filtered to `recipient=request.user`. |
| `POST` | `/api/v1/notifications/{id}/read/` & `/read-all/` | Authenticated (own) | `{}` | `200` | `403` if not recipient. |
| `GET` | `/api/v1/audit-logs/` | `ADMIN` (all), `ORGANIZER` (owned events only) | `?actor=&action=&target_model=&result=&date_from=` | `200`: `AuditLog[]` | Read-only (`POST`/`PATCH`/`DELETE` return `405 Method Not Allowed`). |
| `GET` | `/api/v1/analytics/summary/` | `ORGANIZER` (owned), `ADMIN` (global) | `?event_id=` | `200`: `{total_shifts, total_capacity, confirmed, fill_rate, overlap_rejections, attendance_breakdown}` | Server-side aggregation. |
