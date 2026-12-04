# Phase 10 Remediation & Hardening Plan — VolunteerConnect

**Source Audit:** [FRONTEND_BACKEND_AUDIT.md](file:///C:/Users/LENOVO/.gemini/antigravity/scratch/volunteerconnect/docs/FRONTEND_BACKEND_AUDIT.md)  
**Scope:** Planning only (no application code, configuration, or database changes in this phase).  
**Preserved Architecture:** Django 5.1 + DRF + Django Channels + Redis + PostgreSQL 16 + React 19 + Vite + TypeScript.

---

## 1. Dependency Graph & Recommended Implementation Order

```mermaid
flowchart LR
    T1["Task 10.1 (P0 - Infra/BE)\nPostgreSQL 16 Setup & Migrations"] --> T2["Task 10.2 (P0 - BE/Int)\nPostgreSQL Concurrency & Last-Slot Race Tests"]
    T3["Task 10.3 (P1 - BE+FE)\nServer-Side Event Date & Location Filters"] --> T6["Task 10.6 (P1 - QA)\nFull Regression & Two-Browser Race Gate"]
    T4["Task 10.4 (P1 - FE)\nAdmin Role-Change Selector"] --> T6
    T5["Task 10.5 (P1 - FE)\nReact.lazy() Route Code-Splitting"] --> T6
    T2 --> T6
```

**Recommended Execution Order:**
1. **Task 10.1 (P0):** PostgreSQL 16 local setup, `.env` verification, and migration/seed verification.
2. **Task 10.2 (P0):** PostgreSQL multi-threaded concurrency & idempotency integration tests (`TransactionTestCase`).
3. **Task 10.3 (P1):** Server-side Event `location_name` & date-range filtering (Backend `EventViewSet` + Frontend `EventsListPage`).
4. **Task 10.4 (P1):** Admin Role-Change Selector (`AdminRolesPage` -> `POST /api/v1/auth/users/{id}/approve-role/`).
5. **Task 10.5 (P1):** Frontend bundle optimization (`React.lazy()` + `Suspense` route splitting in `App.tsx`).
6. **Task 10.6 (P0/P1):** Full regression & two-browser simultaneous last-slot Playwright verification against PostgreSQL + Daphne + Redis.

---

## 2. Detailed Remediation Tasks

### Task 10.1 — PostgreSQL 16 Setup & Migration Verification *(Backend / Infra — P0)*
- **Objective:** Unblock real PostgreSQL persistence and verify all 9 app migrations and `seed_data` without `USE_SQLITE_FOR_UNIT_TESTS=1`.
- **Implementation Steps:**
  1. Install/start PostgreSQL 16 on `127.0.0.1:5432`.
  2. Create dedicated database `volunteerconnect` and configure `backend/.env` from `.env.example` (never commit `.env`).
  3. Run `manage.py check`, `manage.py makemigrations --check --dry-run`, `manage.py migrate`, and `manage.py seed_data`.
- **Acceptance Criteria:**
  - `GET /api/v1/health/` returns `{"status": "ok", "database": "ok", "engine": "postgresql"}`.
  - Zero pending migrations and zero constraint/index errors on PostgreSQL 16.
- **Testing Commands:**
  ```powershell
  cd backend
  Remove-Item Env:USE_SQLITE_FOR_UNIT_TESTS -ErrorAction SilentlyContinue
  .\.venv\Scripts\python.exe manage.py check
  .\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
  .\.venv\Scripts\python.exe manage.py migrate
  .\.venv\Scripts\python.exe manage.py seed_data
  ```

---

### Task 10.2 — PostgreSQL Concurrent Signup & Last-Slot Race Testing *(Backend / Integration — P0)*
- **Objective:** Genuinely verify `select_for_update()` row locking (`Volunteer` → `Shift`) under true concurrent PostgreSQL connections.
- **Implementation Steps:**
  1. Create `backend/tests/test_phase10_pg_concurrency.py` using `django.test.TransactionTestCase` and `concurrent.futures.ThreadPoolExecutor` (with `django.db.connections.close_all()` per worker thread).
  2. Test scenarios:
     - **Last-Slot Race:** 2+ volunteers concurrently calling `create_signup()` on a `capacity=1` shift -> **exactly 1** returns `201`, all others return `409 SHIFT_FULL`, `confirmed_count == 1`.
     - **Concurrent Overlapping Shifts:** Same volunteer concurrently submitting two overlapping shifts -> **exactly 1** succeeds, the other returns `409 OVERLAPPING_SHIFT` and writes `AuditLog(result="REJECTED_OVERLAP")`.
     - **Concurrent Idempotent Replay:** Multiple simultaneous requests with the same `Idempotency-Key` -> `Signup` row count remains `1`.
     - **Concurrent Withdrawal + Signup:** One volunteer withdraws while another signs up -> `confirmed_count` remains consistent (`>= 0` and `<= capacity`).
- **Acceptance Criteria:**
  - All concurrency tests pass strictly against PostgreSQL (`connection.vendor == "postgresql"`), with zero `OperationalError` deadlocks or capacity overflows.
- **Testing Commands:**
  ```powershell
  cd backend
  Remove-Item Env:USE_SQLITE_FOR_UNIT_TESTS -ErrorAction SilentlyContinue
  .\.venv\Scripts\python.exe -m pytest tests/test_phase10_pg_concurrency.py
  ```

---

### Task 10.3 — Server-Side Event Date & Location Filtering *(Backend + Frontend — P1)*
- **Objective:** Replace client-side page-only location/date filtering in `EventsListPage.tsx` with true server-side DRF filtering across all paginated pages.
- **Backend Scope (`backend/apps/events/views.py`):**
  - Add `django_filters.FilterSet` (`EventFilter`) supporting `location` (`icontains`), `date_from` (`start_at__date__gte`), and `date_to` (`start_at__date__lte`) alongside existing `status`, `organizer`, and `search`.
- **Frontend Scope (`frontend/src/pages/public/EventsListPage.tsx`):**
  - Pass `location_name` / `date_from` / `date_to` query params to `GET /api/v1/events/` and add a "Clear Filters" button.
- **Acceptance Criteria:**
  - Filtering by location or date queries `/api/v1/events/?location=...&date_from=...` and returns matching results across all pages.
  - Vitest test verifies query params are forwarded to `api.get("/events/", ...)`.
- **Testing Commands:**
  ```powershell
  cd backend; .\.venv\Scripts\python.exe -m pytest tests/test_phase05_core_crud.py
  cd frontend; npm run test
  ```

---

### Task 10.4 — Admin Role-Change Selector *(Frontend — P1)*
- **Objective:** Expose full role governance (`VOLUNTEER`, `ZONE_LEAD`, `ORGANIZER`, `ADMINISTRATOR`) in `AdminRolesPage` (`frontend/src/pages/admin/AdminPortal.tsx`) using the existing `POST /api/v1/auth/users/{id}/approve-role/` endpoint.
- **Implementation Steps:**
  1. Add a per-row role `<select>` (`VOLUNTEER`, `ZONE_LEAD`, `ORGANIZER`, `ADMINISTRATOR`) and `Save Role` action in `AdminRolesPage` (disabled for the currently logged-in admin's own row to prevent self-demotion).
  2. Keep existing `Approve` and `Suspend` buttons.
- **Acceptance Criteria:**
  - Administrator can promote a `VOLUNTEER` to `ZONE_LEAD` or `ORGANIZER`, triggering `ROLE_APPROVE` in `AuditLog`.
  - Non-admin users still receive `403 Forbidden` if calling `/api/v1/auth/users/{id}/approve-role/` directly.
- **Testing Commands:**
  ```powershell
  cd frontend; npm run test
  ```

---

### Task 10.5 — Frontend Bundle Optimization with `React.lazy()` *(Frontend — P1)*
- **Objective:** Eliminate the Vite `> 500 kB` chunk warning (`917.12 kB` single bundle) by code-splitting role portals and heavy animation/planner routes.
- **Implementation Steps:**
  1. Convert `VolunteerPortal`, `OrganizerPortal`, `ZoneLeadPortal`, `AdminPortal`, and `EventDetailPage` imports in `frontend/src/App.tsx` to `React.lazy(() => import(...))`.
  2. Wrap `<AppRoutes />` in `<Suspense fallback={<LoadingState label="Loading workspace..." />}>`.
- **Acceptance Criteria:**
  - `npm run build` succeeds with initial entry chunk `< 500 kB` (or cleanly split vendor/portal chunks).
  - All routes load cleanly in Vitest and Playwright without flash of broken UI.
- **Testing Commands:**
  ```powershell
  cd frontend; npm run build; npm run test
  ```

---

### Task 10.6 — Full Regression & Two-Browser Last-Slot E2E Gate *(Integration — P0/P1)*
- **Objective:** Verify the entire stack (PostgreSQL 16 + Redis + Daphne ASGI + Vite) end-to-end, including a real two-browser simultaneous last-slot race in Playwright.
- **Implementation Steps:**
  1. Update `frontend/e2e/volunteerconnect.spec.ts` to have Browser 1 (`volunteer1`) and Browser 2 (`volunteer2`) click `Sign Up` concurrently (`Promise.all`) on a `capacity=1` shift, asserting that **one** browser shows confirmation and the **other** shows `409` / full-capacity rejection, and both update live via WebSockets.
- **Acceptance Criteria:**
  - `pytest` (all backend + PG concurrency + Redis tests): **100% PASS**.
  - `vitest run` + `tsc -b` + `vite build`: **100% PASS**.
  - `npx playwright test` (including two-browser last-slot race): **100% PASS**.
- **Testing Commands:**
  ```powershell
  # With PostgreSQL 16, Redis, Daphne ASGI, and Vite running:
  cd backend; .\.venv\Scripts\python.exe -m pytest
  cd frontend; npm run build; npm run test; npx playwright test
  ```
