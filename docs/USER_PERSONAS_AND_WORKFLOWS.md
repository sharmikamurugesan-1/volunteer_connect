# User Personas & Core Workflows

**Project:** `VolunteerConnect - Live Shift Planner`  
**SRS Reference:** Cybernaut SRS 10 (v2.0) — Sections 2, 4, 5, 7  

---

## 1. Target User Personas

All personas use synthetic, minimal profile data in compliance with SRS Section 6 (Privacy: no Aadhaar, health details, financial details, or personal home addresses).

### Persona 1: Maya Nair — Community Volunteer (`VOLUNTEER`)
- **Profile:** University student / weekend community helper.
- **Goals:** Browse upcoming events, filter open shifts by zone/time, sign up without accidentally double-booking, track confirmed shifts and attendance, receive instant alerts if a shift time changes or is cancelled.
- **Pain Points:** Arriving at an event only to find a shift is overstaffed or cancelled; losing track of overlapping commitments.
- **Key Workflows:** Explore Opportunities -> Check Live Vacancies -> Sign Up (with Idempotency) -> Receive Confirmation & Live Updates -> Check Attendance.

### Persona 2: Arjun Mehta — Event Organizer (`ORGANIZER`)
- **Profile:** Non-profit operations coordinator managing multi-zone community drives (e.g., food distribution, marathon support, neighborhood cleanups).
- **Goals:** Create events and zones, publish shifts with strict headcount caps, adjust capacities safely mid-event, broadcast announcements, monitor attendance and fill rates.
- **Pain Points:** Outdated spreadsheets showing phantom vacancies; volunteers signing up for simultaneous shifts across different zones.
- **Key Workflows:** Create Event & Zones -> Publish Shifts -> Approve/Manage Roster -> Adjust Shift Capacity Safely -> Broadcast Announcements -> Review Analytics & Attendance.

### Persona 3: Priya Sharma — Zone Lead (`ZONE_LEAD`)
- **Profile:** On-ground supervisor responsible for a specific operational zone (e.g., "Registration Desk", "Medical Aid Tent", "Logistics Gate").
- **Goals:** View real-time roster for their assigned zone(s), mark volunteer check-in / check-out / no-show, coordinate shift coverage, send zone-specific announcements.
- **Pain Points:** Not knowing when a volunteer withdraws last-minute or when a coordinator updates capacity.
- **Key Workflows:** Monitor Zone Dashboard -> Coordinate Assigned Volunteers -> Mark Live Attendance -> Send Zone Announcements.

### Persona 4: Vikram Rao — Platform Administrator (`ADMIN`)
- **Profile:** Organization IT / operations lead overseeing platform integrity, role governance, and audit compliance.
- **Goals:** Approve role elevation requests, oversee all events and shifts, inspect immutable `AuditLog` trails, monitor WebSocket/system health, resolve edge-case conflicts.
- **Pain Points:** Unauthorized role changes, silent data corruption, lack of accountability for capacity overrides.
- **Key Workflows:** Approve Roles & Users -> Inspect Live Activity & Audit Logs -> Oversee System Settings & Analytics -> Intervene on Conflicts.

---

## 2. Core End-to-End Workflows

### 2.1 Shift Signup & Concurrency Protection Workflow
```mermaid
sequenceDiagram
    actor V1 as Volunteer A (Browser 1)
    actor V2 as Volunteer B (Browser 2)
    participant API as DRF Signup API
    participant DB as PostgreSQL (atomic + FOR UPDATE)
    participant WS as Django Channels (Redis)

    Note over DB: Shift SHF-001 has capacity=5, confirmed=4 (1 seat left)
    par Simultaneous Last-Seat Request
        V1->>API: POST /api/v1/signups/ (Idempotency-Key: k1)
        V2->>API: POST /api/v1/signups/ (Idempotency-Key: k2)
    end

    API->>DB: BEGIN TXN (V1 acquires row lock on Shift SHF-001)
    DB-->>DB: Check Volunteer A approval & time overlap -> OK
    DB-->>DB: Check confirmed_count (4) < capacity (5) -> OK
    DB-->>DB: Insert Signup(CONFIRMED), confirmed_count=5, Write AuditLog
    API->>DB: COMMIT TXN
    API-->>V1: 201 Created (Signup Confirmed)
    API->>WS: Broadcast shift.updated (vacancies=0) to Event/Shift groups

    DB-->>API: V2 acquires row lock on Shift SHF-001
    DB-->>DB: Check confirmed_count (5) < capacity (5) -> FAIL
    DB-->>DB: Write AuditLog (result=REJECTED_CAPACITY_FULL)
    API-->>V2: 409 Conflict ("Shift is at full capacity")
    WS-->>V1: Live vacancy badge updates to 0
    WS-->>V2: Live vacancy badge updates to 0 + Conflict toast
```

### 2.2 Overlap Prevention Workflow
```mermaid
flowchart TD
    A[Volunteer submits Signup for Shift S_new] --> B{User authenticated & Volunteer approved?}
    B -- No --> R1[403 Forbidden + AuditLog REJECTED]
    B -- Yes --> C[Acquire TXN + Lock Volunteer's active Signups]
    C --> D{Already signed up for S_new?}
    D -- Yes --> R2[409 Conflict: Duplicate Signup]
    D -- No --> E{Any CONFIRMED Signup overlaps S_new.start..end?}
    E -- Yes --> R3[409 Conflict: Overlapping Shift Details Returned]
    E -- No --> F{S_new.confirmed_count < S_new.capacity?}
    F -- No --> R4[409 Conflict: Shift Full]
    F -- Yes --> G[Create Signup CONFIRMED + Increment count + AuditLog + WS Push]
```

### 2.3 Mid-Session Capacity Reduction Workflow (CP-5 Scenario)
1. Organizer updates `Shift.capacity` from `10` to `6` when `confirmed_count` is `8`.
2. Backend validates:
   - `new_capacity >= 1`
   - If `new_capacity < confirmed_count`:
     - **Option A (Recommended — Pending Mentor Confirmation):** Preserve all 8 existing `CONFIRMED` signups (no silent deletion), set `vacancies = 0`, flag shift with `is_over_capacity = True`, block any new signups until `confirmed_count < capacity`, record `AuditLog` (`old_state: {capacity: 10}`, `new_state: {capacity: 6}`), and send `Notification` + WebSocket broadcast to Organizer, Zone Lead, and affected Volunteers.
3. All audit history from prior signups and the capacity change remains 100% intact.

### 2.4 Live Attendance & Schedule Change Notification Workflow
- **Schedule Change:** Organizer edits `Shift.start_time` / `Shift.end_time` or cancels a shift -> Backend re-checks affected volunteers for newly introduced overlaps (flagging conflicts), writes `AuditLog`, creates `Notification` rows for all `CONFIRMED` volunteers + Zone Lead, and broadcasts `shift.updated` + `notification.created` over WebSockets.
- **Attendance:** Zone Lead (for their zone) or Organizer marks `Attendance.status` (`CHECKED_IN`, `COMPLETED`, `NO_SHOW`) -> `AuditLog` records actor, old/new state, and timestamp -> Live dashboard headcounts update via WebSockets.
