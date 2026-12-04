# VolunteerConnect — Localhost Demo Readiness Report

**Verified At:** 2026-12-02T11:51+05:30  
**Demo Status:** **READY FOR LOCALHOST DEMO** *(using existing SQLite dev database + live Redis + Daphne ASGI + Vite)*

---

## 1. Live Service Status (All Pre-Existing Daemons Reused)

| Service | Address / Port | Status | Evidence |
| :--- | :--- | :---: | :--- |
| **Frontend (Vite React)** | `http://localhost:5173` (`127.0.0.1:5173`) | **RUNNING** | HTTP `200 OK` |
| **Backend (Daphne ASGI)** | `http://127.0.0.1:8000` | **RUNNING** | `GET /api/v1/health/` → `{"status":"ok","database":"ok","engine":"sqlite"}` |
| **Redis Server** | `127.0.0.1:6379` | **RUNNING** | TCP `6379` open; WebSocket `Live • Last updated` active in browser |
| **Database** | `backend/test_unit_only.sqlite3` | **ACTIVE** | Seeded synthetic demo data intact |
| **PostgreSQL 16** | `127.0.0.1:5432` | **BLOCKED** | Not installed on host (deferred per Phase 10 plan) |

---

## 2. Verified Demo Flows (`npx playwright test` — `4 passed` in `33.0s`)

- **Public Website (`http://localhost:5173`):** 14-section landing page, interactive `LiveShiftPlanner` (Week/Month toggle + Shift Detail Modal), `/events` listing, `/events/:id` detail, and `390x844` mobile layout (`0` horizontal overflow) — **PASS**.
- **Authentication & RBAC:** Login, Sign Out, and direct API `403 Forbidden` boundary check (`/api/v1/auth/users/` as Volunteer) — **PASS**.
- **Volunteer Portal:** Overview, Schedule, Attendance, Announcements, Shift Sign Up, and Withdrawal — **PASS**.
- **Organizer, Zone Lead & Admin Portals:** Organizer Dashboard & Volunteer Roster, Zone Lead Dashboard & Attendance Management, Administrator Dashboard & Immutable Audit Logs — **PASS**.
- **Two-Browser Live WebSocket Sync:** Verified two independent browser sessions connected with live status indicator — **PASS**.

---

## 3. Demo Accounts (Existing Seeded Accounts Only)
Password for all local seeded accounts: `DevPass!2026`

- **Administrator:** `admin@volunteerconnect.local`
- **Organizer:** `organizer1@volunteerconnect.local` (or `organizer2@volunteerconnect.local`)
- **Zone Lead:** `zonelead1@volunteerconnect.local` (or `zonelead2@volunteerconnect.local`)
- **Volunteer:** `volunteer1@volunteerconnect.local` .. `volunteer4@volunteerconnect.local`
