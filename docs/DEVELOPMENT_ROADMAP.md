# Development Roadmap & Optional Enhancements Evaluation

**Project:** `VolunteerConnect - Live Shift Planner`  
**SRS Reference:** Cybernaut SRS 10 (v2.0) — Sections 8, 9, 10, 11, 12  

---

## 1. Phase-Wise Development Roadmap

> **Strict Execution Rule:** Phase 03+ implementation **must not begin** until Phase 01 & 02 documentation is reviewed and approved. Optional enhancements (Section 2) are strictly deferred to Phase 04+ so they never jeopardize mandatory SRS checkpoints.

### Phase 01 & 02: Product Analysis & Complete System Design *(Current Phase)*
- **Objective:** Verify Cybernaut SRS 10 (v2.0) and produce complete, consistent, implementation-ready architecture documentation.
- **Deliverables:** 12 markdown documents in `docs/` (`PROJECT_BLUEPRINT.md` through `DEVELOPMENT_ROADMAP.md`).
- **Relevant Checkpoints:**
  - **CP-1 (Proposal):** Assigned title, personas, framework rationale, sitemap/wireframes.
  - **CP-2 (Design):** ERD, role-permission matrix, API/page specs, real-time & test plans.

### Phase 03A–03D / Phases 03–08 Implementation Status
- **Phases 03–05 (Foundation, Auth/RBAC, Core CRUD & Seed):** Implemented in `backend/` and `frontend/`.
- **Phase 06 (Scheduling Engine, CP-5 Capacity, Django Channels + Redis):** Implemented in `apps/signups/services.py`, `apps/scheduling/services.py`, `apps/realtime/`, and `frontend/src/hooks/useLiveSync.ts`.
- **Phase 07 (Hybrid UI + GSAP/ScrollTrigger/Lenis/Motion):** Implemented in `LandingPage.tsx`, `DashboardLayout.tsx`, `MotionPrimitives.tsx`, and all 4 role portals.
- **Phase 08 (Testing & QA):** 24 backend `pytest` tests + 5 frontend `Vitest` tests passing in isolated mode; Playwright E2E suite authored in `frontend/e2e/volunteerconnect.spec.ts`; live PostgreSQL/Daphne/Playwright verification blocked until PostgreSQL 16 is installed locally.
- **Objective:** Build the normalized PostgreSQL schema, predictable IDs, server-side RBAC, and core DRF CRUD endpoints.
- **Features:** Custom `User` + `Volunteer`, `Event`, `Zone`, `Shift`, `Signup`, `Attendance`, `Announcement`, `AuditLog`, `Notification`, `IdempotencyRecord`; `seed_data` command; OpenAPI/Swagger (`/api/docs/`).
- **Technical Implementation:** Django models + migrations + `CheckConstraint`/`UniqueConstraint`; DRF ViewSets + `django-filter`; atomic `select_for_update()` signup & capacity-reduction services.
- **Dependencies:** PostgreSQL, Python/Django/DRF.
- **Testing & Completion Criteria:** `pytest` suite (10+ unit/API/RBAC bypass tests) passing; zero direct-URL/API bypasses.
- **Relevant Checkpoint:** **CP-3 (Core Build)**.

### Phase 03B: Real-Time Layer (Django Channels + Redis)
- **Objective:** Enable sub-second WebSocket updates, authenticated groups, and stale-state/reconnection handling.
- **Features:** `LiveSyncConsumer` (`/ws/live/`), `transaction.on_commit` broadcasters, heartbeat (`ping`/`pong`), `Notification` persistence.
- **Dependencies:** Phase 03A, Redis, `channels`, `channels_redis`, `daphne`.
- **Testing & Completion Criteria:** `WebsocketCommunicator` tests verifying group isolation (e.g., Volunteer cannot join `admin_live_feed`) and broadcast payloads.

### Phase 03C: Frontend Hybrid UI (Public Light + Dashboard Dark)
- **Objective:** Implement the React + Vite + TypeScript + Tailwind + shadcn/ui application with GSAP/Motion/Lenis choreography.
- **Features:** Light public site (`/`, `/events`, `/events/:id`, `/login`, `/register`); Dark role portals (`/app/volunteer`, `/app/organizer`, `/app/zone`, `/app/admin`); Live status bar (`Last updated`), `<DisconnectedBanner />`, `<EmptyState />`, `<PermissionDeniedState />`.
- **Dependencies:** Phase 03A + 03B APIs & WebSockets.
- **Testing & Completion Criteria:** Vitest + React Testing Library component tests; `prefers-reduced-motion` verified.

### Phase 03D: Concurrency QA, Two-Browser Demo & Hidden Challenge Readiness
- **Objective:** Satisfy the SRS Minimum Quality Gate (15+ tests, 3 timestamped state changes, 2-browser live demo) and prepare for mentor unseen challenges.
- **Features:** Playwright E2E suite (simultaneous last-seat signup, overlap rejection, mid-session capacity reduction, WebSocket disconnect/reconnect).
- **Dependencies:** Phase 03C.
- **Testing & Completion Criteria:** All 15+ tests pass; 3 timestamped state changes captured; clean-environment setup verified from `.env.example`.
- **Relevant Checkpoints:** **CP-4 (Live Demo)**, **CP-5 (Hidden Challenge)**.

### Phase 03E: Final Report & Viva Defense
- **Objective:** Assemble Cybernaut Final Report (Sections 01–08 per SRS Section 10) and submission checklist artifacts.
- **Deliverables:** Final PDF/Markdown report, screenshots, 3 timestamped event logs, Git history, `.env.example`, README, originality & AI-disclosure statement.
- **Relevant Checkpoint:** **CP-6 (Defense)**.

---

## 2. Evaluation of Optional Advanced Enhancements

Per SRS Section 3 & 4, these features are **not** part of mandatory SRS scope and must **only** be considered after **CP-4 / CP-5** are 100% passing:

| Enhancement | Value | Implementation Complexity | Recommendation |
| :--- | :--- | :--- | :--- |
| **QR Attendance** | High — fast on-ground check-in by Zone Leads. | Medium (QR token generation + camera scan UI). | **Defer to Phase 04+** (Manual Zone Lead check-in satisfies mandatory `Attendance` entity). |
| **Smart Volunteer Matching** | Medium — ranks volunteers by skills & availability. | Medium-High (scoring algorithm + skill taxonomy). | **Defer to Phase 04+** (Server-side filter/search satisfies `FR-06`). |
| **Shift Recommendations** | Medium — suggests non-overlapping shifts to volunteers. | Medium (time-window query excluding conflicts). | **Defer to Phase 04+** (Explore Opportunities with conflict badge covers core need). |
| **Interactive Event Map** | Medium — visual zone layout for large venues. | High (SVG/Canvas/Mapbox floorplan + coordinates). | **Defer to Phase 04+** (`Zone` list/cards cover mandatory requirement). |
| **Volunteer Achievement System** | Low-Medium — badges/hours milestones for retention. | Low-Medium (badge rules + profile display). | **Defer to Phase 04+**. |
| **Advanced Reporting** | Medium — custom PDF/Excel executive summaries. | Medium (WeasyPrint/openpyxl async jobs). | **Defer to Phase 04+** (Clean CSV export + Analytics page covers core need). |
| **PWA Support** | Low-Medium — installable mobile shell & offline cache. | Medium (Service Worker + cache invalidation risks with live data). | **Defer to Phase 04+** (Offline cache can conflict with strict `FR-04` stale-data accuracy if not careful). |
