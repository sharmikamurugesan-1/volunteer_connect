# VolunteerConnect - Live Shift Planner: Project Blueprint

**Document Status:** Phase 01 & 02 Architecture Blueprint (Documentation Only)  
**Source of Truth:** Cybernaut SRS 10 — Real-Time Web Application SRS (Version 2.0, Brief 10 of 13)  
**Assigned Project Title:** `VolunteerConnect - Live Shift Planner` *(Mandatory, Fixed — Do Not Alter Without Mentor Approval)*  
**Mandatory Framework:** Django (Python)  

---

## 1. Executive Summary

**VolunteerConnect - Live Shift Planner** is a multi-role, database-backed, real-time volunteer coordination platform designed for community organizations that schedule volunteers across multi-zone events. The platform eliminates two recurring operational failures identified in the SRS: **overlapping volunteer assignments** and **outdated shift headcounts**.

This blueprint establishes a production-grade architecture combining a **Django + Django REST Framework + Django Channels** backend (backed by **PostgreSQL** and **Redis**) with a **React + Vite + TypeScript + Tailwind CSS + shadcn/ui** frontend featuring a **Hybrid Visual Direction** (a high-craft light-theme public showcase and a high-density dark-theme enterprise coordination dashboard).

---

## 2. Classification of Requirements & Decisions

To preserve strict fidelity to Cybernaut SRS 10 (v2.0), all items in this blueprint are explicitly categorized into three tiers:

| Tier | Definition | Examples |
| :--- | :--- | :--- |
| **Mandatory (SRS)** | Explicitly required by Cybernaut SRS 10 (v2.0). Cannot be omitted, weakened, or altered without mentor approval. | Title `VolunteerConnect - Live Shift Planner`, Django backend, 4 user roles, 7 suggested entities, FR-01 through FR-08, 3 core business rules, NFRs, 6 checkpoints (CP-1 to CP-6), 15+ tests, 2-browser live demo, 3 timestamped state changes. |
| **Proposed Technical Decisions** | Architectural choices made to satisfy the SRS at commercial SaaS quality. | React + Vite + TypeScript SPA, DRF, PostgreSQL (`SELECT FOR UPDATE` + Exclusion/Unique constraints), Django Channels + Redis WebSockets, Hybrid Light/Dark UI, GSAP + ScrollTrigger + Motion + Lenis, OpenAPI/Swagger (`drf-spectacular`). |
| **Optional Enhancements** | Value-add features evaluated in Section 7; strictly deferred past mandatory SRS completion. | QR attendance check-in, smart volunteer matching, shift recommendations, interactive event map, achievement badges, advanced PDF/CSV reporting, PWA offline support. |

---

## 3. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer (React + Vite + TypeScript)"]
        Pub["Public Site (Light Theme)\nHome, Events, Details, Auth"]
        Dash["Role Dashboards (Dark Theme)\nVolunteer, Organizer, Zone Lead, Admin"]
        WSClient["WebSocket Client\nHeartbeat, Reconnect, Stale Banner"]
    end

    subgraph Edge["API & Realtime Gateway (ASGI - Daphne / Uvicorn)"]
        DRF["Django REST Framework\nREST API + OpenAPI/Swagger"]
        Channels["Django Channels\nAuthenticated WS Consumers"]
    end

    subgraph Core["Django Domain & Concurrency Layer"]
        RBAC["Server-Side RBAC & Object Permissions"]
        Txn["Atomic Transactions\nSELECT FOR UPDATE + Idempotency Keys"]
        Audit["Immutable AuditLog Writer"]
        Notif["Notification Dispatcher"]
    end

    subgraph Data["Persistence & Messaging"]
        PG[("PostgreSQL\nNormalized Schema + Constraints")]
        Redis[("Redis\nChannel Layer + Cache + Locks")]
    end

    Pub -->|HTTPS / JSON + CSRF| DRF
    Dash -->|HTTPS / JSON + CSRF| DRF
    Dash <-->|WSS / JSON| Channels
    WSClient --- Dash

    DRF --> RBAC --> Txn
    Channels --> RBAC
    Txn --> PG
    Txn --> Audit --> PG
    Txn --> Notif --> PG
    Notif -->|Group Broadcast| Redis
    Channels <-->|Pub/Sub| Redis
```

---

## 4. Confirmed Technology Stack & Technical Justification

### 4.1 Backend Stack (Mandatory Django Core + Proposed Extensions)
| Layer | Technology | Technical Justification |
| :--- | :--- | :--- |
| **Core Framework** | **Python + Django** *(Mandatory)* | Explicitly mandated by SRS 10. Provides mature ORM, atomic transactions, built-in password hashing (`PBKDF2`/`Argon2`), CSRF protection, and migrations. |
| **REST API** | **Django REST Framework (DRF)** *(Proposed)* | Cleanly separates API serialization, server-side filtering (`django-filter`), pagination, throttling, and declarative permission classes (`FR-01`, `FR-03`, `FR-06`). |
| **API Docs** | **drf-spectacular (OpenAPI 3 / Swagger)** *(Proposed)* | Auto-generates interactive Swagger/Redoc specs directly from DRF serializers and views, preventing doc-code drift. |
| **Real-Time** | **Django Channels + Redis** *(Proposed for FR-04)* | Native ASGI WebSocket integration with Django's auth session middleware; Redis channel layer enables multi-worker pub/sub for instant two-browser updates. |
| **Database** | **PostgreSQL** *(Proposed)* | Required for true row-level locking (`SELECT ... FOR UPDATE`), `CheckConstraint`, `UniqueConstraint` with partial conditions, and `btree_gist` exclusion constraints for time-overlap prevention. |

### 4.2 Frontend Stack (Proposed)
| Layer | Technology | Technical Justification |
| :--- | :--- | :--- |
| **Build & Core** | **React 18+ + Vite + TypeScript** *(Proposed)* | Strict static typing prevents API contract mismatches; Vite delivers fast HMR and optimized production bundles. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui** *(Proposed)* | Token-driven dual-theme system (light public / dark dashboard) with accessible Radix UI primitives (`WCAG 2.1 AA`). |
| **Animation** | **GSAP + ScrollTrigger, Motion, Lenis** *(Proposed)* | GSAP + ScrollTrigger + Lenis power editorial scroll storytelling on public pages; Motion handles state-driven micro-interactions and layout transitions in dashboards. |
| **3D (Selective)** | **Three.js / React Three Fiber** *(Proposed, Optional)* | Used *only* if justified (e.g., subtle ambient hero particle field on the public landing page, disabled under `prefers-reduced-motion`). |

### 4.3 Testing & Quality Assurance Stack
- **Backend:** `pytest`, `pytest-django`, `Django TestCase` / `TransactionTestCase` (for multi-threaded concurrency tests), `channels.testing.WebsocketCommunicator`.
- **Frontend:** `Vitest` + `React Testing Library` (component & hook tests).
- **End-to-End & Live Gate:** `Playwright` (automated two-browser simultaneous signup, conflict rejection, and WebSocket stale-state verification).

---

## 5. Hybrid Visual Direction Summary

| Surface | Theme | Palette | Aesthetic & Purpose |
| :--- | :--- | :--- | :--- |
| **Public Website** | **Premium Light** | Pure White (`#FFFFFF`), Soft Grey (`#F8FAFC`), Electric Blue (`#2563EB`) | Editorial typography, cinematic event photography, clear storytelling, high-conversion onboarding. |
| **Authenticated Dashboards** | **Premium Dark** | Midnight Navy (`#0B1120`), Deep Blue (`#111827`), Electric/Metallic Blue (`#3B82F6`), Teal Success (`#14B8A6`) | Enterprise SaaS command center: crisp data density, live vacancy counters, connection health pill, zero decorative clutter. |

---

## 6. Core Domain Entities (Mandatory SRS Entities + Supporting Models)

1. **`Event`** *(Mandatory)* — Community event container with organizer, schedule window, and status.
2. **`Zone`** *(Mandatory)* — Physical or operational sub-area within an event, optionally assigned to a Zone Lead.
3. **`Shift`** *(Mandatory)* — Time-bounded work slot within a Zone/Event with `capacity`, `confirmed_count`, and status.
4. **`Volunteer`** *(Mandatory)* — Volunteer profile linked to a user account, with approval status, skills summary, and availability notes (strictly minimal synthetic data per SRS Privacy rule).
5. **`Signup`** *(Mandatory)* — Join/assignment record linking `Volunteer` and `Shift` with lifecycle states (`PENDING`, `CONFIRMED`, `WITHDRAWN`, `REJECTED`, `CANCELLED`).
6. **`Attendance`** *(Mandatory)* — Check-in/check-out and status tracking (`EXPECTED`, `CHECKED_IN`, `COMPLETED`, `NO_SHOW`) linked to a confirmed `Signup`.
7. **`Announcement`** *(Mandatory)* — Targeted broadcast from Organizers, Zone Leads, or Admins to event/zone participants.
8. **`AuditLog`** *(Supporting, Mandatory via FR-07)* — Immutable record of `actor`, `action`, `target_model`, `target_id`, `timestamp`, `old_state`, `new_state`, and `result`.
9. **`Notification`** *(Supporting, Mandatory via Business Rule)* — Per-user persistent notification for schedule changes, capacity updates, role approvals, and announcements.

---

## 7. Scope Boundaries & Exclusions (SRS Section 3 & 6)

- **In Mandatory Scope:** Role-based entry, normalized database, multi-user concurrency control, overlap prevention, capacity enforcement, live vacancy updates, schedule-change notifications, server-side search/filtering, audit logging, synthetic seed data, and 15+ automated tests.
- **Explicitly Excluded (Outside Mandatory Scope):** Payment gateways, external private social/OAuth accounts, restricted PII (Aadhaar, health details, financial details, personal home addresses).

---

## 8. Unresolved Decisions Requiring Mentor Approval

The following items are **not** invented or assumed as approved; they are flagged for mentor sign-off at **CP-1 (Proposal)** / **CP-2 (Design)**:
1. **Project Registration Metadata:** Student ID(s), batch, department, assigned mentor name, and scheduled review dates (CP-1 through CP-6).
2. **Volunteer Approval Policy:** Does a newly registered `Volunteer` require Organizer/Admin approval before signing up for shifts, or are Volunteers auto-approved while `Organizer`/`Zone Lead` role elevations require Admin approval?
3. **Mid-Session Capacity Reduction Policy (CP-5):** When an Organizer reduces `Shift.capacity` below current `confirmed_count`, should existing confirmed signups be preserved (over-capacity grandfathered, new signups blocked) or should excess signups be flagged for manual reassignment? *(Recommended: preserve existing confirmed signups, block new signups, emit high-priority warning + audit log.)*
4. **Public vs. Authenticated Browsing:** Should `Explore Events` and `Event Details` be visible to unauthenticated visitors (read-only public showcase), while all shift signups and dashboards require authentication?
