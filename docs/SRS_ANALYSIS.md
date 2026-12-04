# SRS Analysis: Cybernaut SRS 10 (Version 2.0)

**Source Document:** `Mini Project 1 (1).pdf` (Cybernaut — Endeavour to Explore, Brief 10 of 13, SRS Version 2.0)  
**Assigned Project Title:** `VolunteerConnect - Live Shift Planner`  
**Mandatory Framework:** `DJANGO`  

---

## 1. Source Verification Summary

- **Pages Verified:** 4 of 4 pages inspected completely via visual page inspection.
- **Project Title:** `VolunteerConnect - Live Shift Planner` (Fixed assignment; cannot be changed without mentor approval).
- **Problem Context (SRS Section 2):** Community organisations schedule volunteers across events but run into overlapping assignments and outdated headcounts. Build a multi-role Django roster and live coordination portal.
- **Intended Users:** Volunteer, Organizer, Zone Lead, Administrator.

---

## 2. Requirement-by-Requirement Traceability Matrix

### 2.1 Application-Specific Business Requirements (SRS Section 4)
| ID | Mandatory SRS Rule | Architectural Enforcement |
| :--- | :--- | :--- |
| **BR-01** | Publish shifts | Organizers/Admins create and transition `Shift` records from `DRAFT` to `PUBLISHED` with validated time windows and capacity $\ge 1$. |
| **BR-02** | Sign up | Authenticated, approved Volunteers can sign up for `PUBLISHED` shifts via atomic REST endpoints (`POST /api/v1/signups/`). |
| **BR-03** | Approve roles | Administrators (and Organizers where scoped) approve pending role/volunteer requests; unapproved users cannot perform privileged or signup mutations. |
| **BR-04** | Disallow overlapping assignments | Enforced in PostgreSQL + Django `transaction.atomic()` using `SELECT FOR UPDATE` on the Volunteer's active signups and time-range overlap check (`start_time < other.end_time AND end_time > other.start_time`). |
| **BR-05** | Disallow excess-capacity assignments | Enforced via row-level lock (`SELECT FOR UPDATE` on `Shift`), DB `CheckConstraint(confirmed_count <= capacity)`, and atomic increment/count verification. |
| **BR-06** | Show live vacancies | Computed as `max(0, capacity - confirmed_count)` and pushed in real time over Django Channels WebSockets upon every signup, withdrawal, or capacity change. |
| **BR-07** | Notify about schedule changes | Any shift time change, cancellation, capacity reduction, or announcement triggers persisted `Notification` rows and real-time WebSocket push to affected users. |

### 2.2 Functional Requirements (SRS Section 5: FR-01 to FR-08)
| ID | SRS Requirement | Implementation Design | Verification Target |
| :--- | :--- | :--- | :--- |
| **FR-01** | A student-defined role-based entry screen and validated create/read/update workflow. | Role-aware login/registration + dedicated role dashboards (`Volunteer`, `Organizer`, `Zone Lead`, `Administrator`) with DRF serializer validation and server-side RBAC. | Unit + API + E2E CRUD tests per role. |
| **FR-02** | A normalized persistent database with predictable IDs, timestamps and input rules. | PostgreSQL 3NF schema with UUID/predictable structured codes (e.g., `EVT-0001`, `SHF-0001`), `created_at`/`updated_at` timestamps, and DB constraints. | Migration & model validation tests. |
| **FR-03** | At least two users can act on shared records; only authorized state changes succeed. | Multi-user concurrent access on shared `Shift`/`Signup`/`Attendance` records; strict server-side permission classes rejecting unauthorized role/object mutations with `403 Forbidden`. | Permission bypass tests & 2-browser demo. |
| **FR-04** | Live update via polling, SSE or WebSockets; dashboard displays last successful update. | Django Channels WebSockets (`/ws/live/`) backed by Redis; UI displays a live connection badge, `Last updated: HH:MM:SS` timestamp, and automatic stale/disconnected banner. | Two-browser live sync & disconnect test. |
| **FR-05** | Conflict/retry/idempotency handling protects data from duplicate or racing actions. | `Idempotency-Key` header support on mutation endpoints, `UniqueConstraint(volunteer, shift)` for active signups, `409 Conflict` responses on race/overlap/full-capacity, and safe client retry UX. | Concurrent last-seat & duplicate-click tests. |
| **FR-06** | Server-side filters/search; clear empty, permission-denied and disconnected states. | DRF `SearchFilter` + `DjangoFilterBackend` (status, zone, date, availability); dedicated UI components for Empty, `403` Permission Denied, and WebSocket Disconnected/Stale states. | API filter tests + UI state tests. |
| **FR-07** | Audit history identifies accepted action, actor, time, old/new state and result. | Append-only `AuditLog` model written inside the same DB transaction for every state change and rejected critical action (`actor`, `action`, `timestamp`, `old_state`, `new_state`, `result`). | Audit trail verification after capacity change & rejection. |
| **FR-08** | Reproducible tests and seed data; start/run instructions work on a clean environment. | Django management command `python manage.py seed_data` (synthetic, deterministic), `pytest` suite (15+ tests), `.env.example`, and clean setup README. | Clean-env setup & full test run. |

### 2.3 Non-Functional & Engineering Requirements (SRS Section 6)
1. **Security:** Server-side authorization on every endpoint and WebSocket consumer; validated inputs; secure HTTP-only session cookies; Django password hashing; CSRF protection on state-changing requests; zero committed secrets (`.env.example` only).
2. **Consistency:** Database constraints and atomic transactions prevent duplicate or conflicting multi-user actions; frontend validation is strictly UX-assistive and never trusted as a security/integrity boundary.
3. **Live Behavior:** WebSockets (via Django Channels + Redis) justified for sub-second bidirectional vacancy/notification updates; UI explicitly displays last successful update timestamp and explains disconnected/stale state.
4. **Privacy:** Synthetic/minimal user data only. Strictly **prohibited**: Aadhaar, health details, financial details, or personal home addresses. Uploaded files and exports protected behind authenticated endpoints.
5. **Quality:** Meaningful automated tests (minimum 15 live/fixture tests), structured failure logging without exposing secrets/stack traces, environment variables for config, safe error pages (`403`/`404`/`500`), reproducible setup.

---

## 3. Suggested Database Entities (SRS Section 4)
All 7 mandatory suggested entities are preserved without omission:
1. `Event`
2. `Shift`
3. `Volunteer`
4. `Signup`
5. `Zone`
6. `Attendance`
7. `Announcement`

Supporting entities required by FR-07 and BR-07:
8. `AuditLog`
9. `Notification`

---

## 4. Checkpoints, Quality Gate & Evaluation Rubric (SRS Sections 8–12)

### 4.1 Six Mentoring Checkpoints
| Gate | Student Evidence | Mentor Verification |
| :--- | :--- | :--- |
| **CP-1 Proposal** | Assigned title, personas, framework rationale, wireframes | Fixed project accepted; rules and scope understood |
| **CP-2 Design** | ERD, permission matrix, APIs/pages, tests planned | Keys, roles, transitions, and NFRs verified |
| **CP-3 Core Build** | Working CRUD/actions, DB migrations, validations, seed data | No bypass through direct URL or API requests |
| **CP-4 Live Demo** | Two browsers, 3 timestamped updates, audit logs, disconnected state | Both clients see correct latest state and stale indicator |
| **CP-5 Hidden Challenge** | Mentor reduces shift capacity after registrations and attempts clashing shift assignment; explain safe remediation | Student solves unseen edge case live; reruns tests |
| **CP-6 Defense** | Git history, tests, restart/deploy guide, report, individual viva | Reproducible run and clear individual explanation |

### 4.2 Minimum Quality Gate (SRS Section 9)
- **Measured Result:** Zero forbidden overlap or capacity violations after **15 live/fixture tests**.
- **Required Demo:** Show **3 timestamped state changes**, simultaneous user requests, and safe handling of a rejected/failed action.
- **Integrity:** Mentor may change one requirement without prior notice; student must explain affected models, endpoints, and tests.

### 4.3 Evaluation Rubric (100 Marks — SRS Section 11)
| Evaluation Area | Marks |
| :--- | :---: |
| Problem understanding, functional objectives and SRS | 15 |
| Data model, API/workflows and backend quality | 20 |
| Roles, security and data consistency | 20 |
| Real-time application and UX | 15 |
| Mentor live change, debugging and test quality | 20 |
| Report, reproducibility and individual viva | 10 |
| **Total** | **100** |
