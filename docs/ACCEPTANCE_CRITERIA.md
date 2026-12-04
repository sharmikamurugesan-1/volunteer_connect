# Acceptance Criteria, Quality Gate & Success Metrics

**Project:** `VolunteerConnect - Live Shift Planner`  
**SRS Reference:** Cybernaut SRS 10 (v2.0) — Sections 3, 5, 7, 9, 11, 12  

---

## 1. Verifiable Acceptance Criteria (Minimum 3 Required by SRS)

### AC-01: Zero Overlapping Assignments & Zero Excess-Capacity Signups
- **Given** a `PUBLISHED` shift `SHF-0001` with `capacity = 5` and `confirmed_count = 4`, and Volunteer A already confirmed on `SHF-0002` (overlapping time window):
  - **When** Volunteer A attempts to sign up for `SHF-0001`, the server **must** reject the request with `409 Conflict` (`SHIFT_OVERLAP_CONFLICT`) and record an `AuditLog` entry (`result = REJECTED_OVERLAP`).
  - **When** Volunteer B and Volunteer C simultaneously submit `POST /api/v1/signups/` for the final seat on `SHF-0001`, **exactly one** succeeds (`201 Created`, `confirmed_count = 5`, `vacancies = 0`) and the other receives `409 Conflict` (`SHIFT_CAPACITY_FULL`).
- **Verification:** Automated multi-threaded `TransactionTestCase` + Playwright 2-browser simultaneous signup test.

### AC-02: Real-Time Two-Browser Synchronization & Stale-State Transparency
- **Given** two authenticated browsers (Browser 1: Organizer, Browser 2: Volunteer) viewing the same event/shift:
  - **When** the Organizer publishes a shift, modifies capacity, or broadcasts an announcement, Browser 2 reflects the updated vacancy/schedule within **< 2 seconds** without a manual page reload, and updates `Last updated: HH:MM:SS`.
  - **When** Browser 2 loses its WebSocket connection (simulated network offline or Redis/ASGI restart), Browser 2 displays a visible **Disconnected / Stale State** banner within **5 seconds** and automatically resyncs state upon reconnection.
- **Verification:** Automated Playwright 2-browser test + live CP-4 demo.

### AC-03: Server-Side RBAC Enforcement & Immutable Audit Trail
- **Given** an authenticated `VOLUNTEER`, `ZONE_LEAD`, or unapproved user:
  - **When** they attempt a direct API call (`curl` / Postman / DevTools) outside their role or object scope (e.g., Volunteer editing shift capacity, Zone Lead marking attendance in another zone, any user deleting `AuditLog`), the server **must** reject with `403 Forbidden` or `405 Method Not Allowed`.
  - **When** any valid state change occurs (including mid-session capacity reduction), an `AuditLog` row is created atomically with `actor`, `action`, `timestamp`, `old_state`, `new_state`, and `result`.
- **Verification:** Automated pytest RBAC suite + CP-3 direct-API bypass check.

### AC-04: Safe Mid-Session Capacity Reduction (CP-5 Readiness)
- **Given** a shift with `capacity = 10` and `confirmed_count = 8`:
  - **When** an Organizer reduces `capacity` to `6`, the system preserves all 8 existing confirmed signups, sets `is_over_capacity = True`, `vacancies = 0`, blocks new signups (`409 Conflict`), preserves all prior `AuditLog` entries, and notifies affected users.

---

## 2. Minimum Quality Gate (SRS Section 9)

| Gate Requirement | Target & Evidence |
| :--- | :--- |
| **15+ Live / Fixture Tests** | Minimum 15 automated tests (`pytest` + `TransactionTestCase` + `WebsocketCommunicator` + `Playwright`) covering CRUD, RBAC bypass, overlap, concurrent last-seat, capacity reduction, withdrawal, idempotency, and audit logging—with **0** overlap or capacity violations. |
| **3 Timestamped State Changes** | Live demo & logged evidence of 3 distinct timestamped state transitions (e.g., `Shift Published` -> `Simultaneous Last-Seat Signup` -> `Mid-Session Capacity Reduction`). |
| **Two-Browser Live Demo** | Side-by-side browsers demonstrating live vacancy updates, rejected/failed action handling (`409` / `403` toast without crashing), and disconnected/stale banner. |
| **Clean Environment Reproducibility** | Fresh clone + `.env.example` + migrations + `seed_data` + test run succeeds without manual DB hacks. |

---

## 3. Success Metrics

- **Data Integrity:** `0` overlapping confirmed signups and `0` unauthorized capacity overflows across all test runs.
- **Real-Time Latency:** `< 1000ms` median WebSocket propagation from DB commit to connected client UI update.
- **Test Coverage:** `>= 85%` backend domain/service coverage on `shifts`, `signups`, `attendance`, and `permissions`.
- **Accessibility & UX:** Zero critical WCAG 2.1 AA contrast or keyboard-trap violations.
