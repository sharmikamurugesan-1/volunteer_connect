# Role & Permission Matrix (Server-Side RBAC)

**Project:** `VolunteerConnect - Live Shift Planner`  
**SRS Reference:** FR-01, FR-03, Section 6 (Security), CP-3 ("No bypass through direct URL or API requests")  

---

## 1. Security Enforcement Architecture

1. **Zero Trust on Frontend:** React route guards only control UI navigation. Every REST endpoint and WebSocket consumer enforces authentication, role checks, and object-level ownership on the server.
2. **Defense-in-Depth Layers:**
   - **Layer 1 (Authentication):** `IsAuthenticated` (or explicit `AllowAny` only on public read-only `GET /events/`, `GET /shifts/` for `PUBLISHED` items, and auth endpoints).
   - **Layer 2 (Role Permission):** Custom DRF `BasePermission` subclasses (`IsApprovedVolunteer`, `IsOrganizerOrAdmin`, `IsZoneLeadOrAbove`, `IsAdminUser`).
   - **Layer 3 (Object-Level Scoping):** `get_queryset()` filters records by ownership/assignment, and `has_object_permission()` blocks direct-ID/URL guessing (`403 Forbidden` + logged).
   - **Layer 4 (Approval Gate):** Users with `approval_status != 'APPROVED'` are blocked from privileged mutations and shift signups (`403 Forbidden`).

---

## 2. Comprehensive Role-Permission Matrix

Legend: **V** = View, **C** = Create, **U** = Update, **D** = Delete/Cancel.

| Entity / Resource | Volunteer (`VOLUNTEER`) | Organizer (`ORGANIZER`) | Zone Lead (`ZONE_LEAD`) | Administrator (`ADMIN`) | Record Access Scope |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Event** | **V** (`PUBLISHED` only) | **V, C, U, D** (Owned) | **V** (Events containing assigned zones) | **V, C, U, D** (All) | Volunteer: `PUBLISHED`; Organizer: `organizer == user`; Zone Lead: assigned; Admin: All. |
| **Zone** | **V** (In `PUBLISHED` events) | **V, C, U, D** (Owned events) | **V, U** (Notes only on assigned zones) | **V, C, U, D** (All) | Zone Lead cannot create/delete zones or reassign `zone_lead_id`. |
| **Shift** | **V** (`PUBLISHED` only) | **V, C, U, D** (Owned events) | **V** (Assigned zones) | **V, C, U, D** (All) | Only Organizer (owned) & Admin can publish, cancel, or edit capacity/times. |
| **Volunteer Profile** | **V, U** (Own profile only) | **V** (Volunteers in owned events) | **V** (Volunteers in assigned zones) | **V, U** (All) | Volunteers cannot edit `approval_status` or `role`. |
| **Role / Approval** | **V** (Own status) | **V** (Event roster) | — | **V, U** (Approve/Reject/Suspend) | Only `ADMIN` can approve `ORGANIZER` / `ZONE_LEAD` role elevations. |
| **Signup** | **V, C, U** (Own: create & withdraw) | **V, U** (Owned events: cancel/withdraw) | **V** (Assigned zones) | **V, C, U** (All) | Volunteer cannot sign up or withdraw on behalf of another volunteer (`403`). |
| **Attendance** | **V** (Own records) | **V, U** (Owned events) | **V, U** (Assigned zones) | **V, U** (All) | Volunteer cannot self-mark `CHECKED_IN` or `COMPLETED` (`403`). |
| **Announcement** | **V** (Events/Zones joined) | **V, C** (Owned events) | **V, C** (Assigned zones only) | **V, C, U, D** (All) | Zone Lead scoped strictly to `zone.zone_lead == user`. |
| **Notification** | **V, U** (Own: mark read) | **V, U** (Own: mark read) | **V, U** (Own: mark read) | **V, U** (Own: mark read) | Strictly `recipient == request.user`. |
| **AuditLog** | — (`403`) | **V** (Owned events only, read-only) | — (`403`) | **V** (All, read-only) | **Immutable**: No role (including `ADMIN`) can update or delete `AuditLog` rows. |
| **Analytics** | — (`403`) | **V** (Owned events) | **V** (Assigned zone stats) | **V** (Platform-wide) | Aggregated server-side per role scope. |

---

## 3. Direct-URL & API Bypass Prevention (CP-3 Verification)

The following attack vectors are explicitly tested in automated security tests:
1. Volunteer calls `POST /api/v1/shifts/` or `PATCH /api/v1/shifts/{id}/` -> `403 Forbidden`.
2. Volunteer calls `POST /api/v1/signups/{other_user_signup_id}/withdraw/` -> `403 Forbidden`.
3. Zone Lead calls `PATCH /api/v1/attendance/{other_zone_attendance_id}/` -> `403 Forbidden`.
4. Organizer A calls `PATCH /api/v1/events/{organizer_b_event_id}/` -> `403 Forbidden`.
5. Unapproved user (`approval_status='PENDING'`) calls `POST /api/v1/signups/` -> `403 Forbidden`.
6. Any user calls `DELETE /api/v1/audit-logs/{id}/` -> `405 Method Not Allowed` / `403 Forbidden`.
