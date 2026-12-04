# UI/UX Redesign Audit — VolunteerConnect

**Audit Date:** 2026-12-01  
**Workspace:** `C:\Users\LENOVO\.gemini\antigravity\scratch\volunteerconnect`  

---

## 1. Current Frontend Structure Audit

| Area | Current Implementation | Gap vs. Redesign Directive |
| :--- | :--- | :--- |
| **Public Landing Page** (`LandingPage.tsx`) | Basic 3-section page (Hero text, 3 uniform cards, 3 featured events). | Missing interactive hero product preview, 14-section storytelling hierarchy (Problem/Solution, 4-Role Ecosystem, How It Works, Live Shift Planner Showcase, Coordination & Analytics, Features, Product Walkthrough, FAQ, Final CTA, Structured Footer). |
| **Event Discovery** (`EventsListPage.tsx`, `EventDetailPage.tsx`) | Basic search input + event grid; event detail shows shift list. | Needs date/location/availability filters, richer event cards with live vacancy summary, signup state badges, and conflict-warning feedback. |
| **Live Shift Planner** | Not implemented as a dedicated interactive planner. | Needs Week & Month views, Event selector, Zone selector, Shift cards, capacity bars, confirmed count, signup status, conflict warning, live WS indicator, and slide-over Shift Detail Panel. |
| **Volunteer Portal** (`VolunteerPortal.tsx`) | 4 routes (`Overview`, `Explore`, `Registrations`, `Profile`). | Missing dedicated **Schedule** (Live Shift Planner), **Attendance** (`GET /attendance/`), and **Announcements** (`GET /announcements/`) views. |
| **Organizer Portal** (`OrganizerPortal.tsx`) | 3 routes (`Overview`, `Events`, `Shifts`). | Missing **Zone Creation**, **Volunteer Roster** (`GET /volunteers/`, `GET /signups/`), **Capacity Monitoring**, **Attendance**, and **Announcements** (`GET/POST /announcements/`) views. |
| **Zone Lead Portal** (`ZoneLeadPortal.tsx`) | 3 routes (`Dashboard` with inline attendance/announcements, `Zone Overview`, `Assigned Events`). | Needs dedicated structured routes: `Zone Overview`, `Assigned Shifts`, `Volunteer Roster`, `Attendance Management`, `Zone Announcements`, and `Live Updates`. |
| **Administrator Portal** (`AdminPortal.tsx`) | 3 routes (`Command Center`, `User Management`, `Event Oversight`). | Needs dedicated `Platform Overview`, `User Management`, `Role Management`, `Event Management`, `Zone Management`, `Analytics`, `Audit Logs`, and `System Activity`. |
| **Design System & Shared UI** | Tokens in `index.css` + `StatusStates.tsx`. | Needs reusable `Button`, `Badge`, `Card`, `Modal`, `Table`, `Input/Select` primitives in `src/components/ui/` with consistent Lucide icons and WCAG AA focus states. |

---

## 2. Preserved Backend Contracts & Business Logic
- **Zero Breaking Changes:** All Django models (`User`, `Volunteer`, `Event`, `Zone`, `Shift`, `Signup`, `Attendance`, `Announcement`, `AuditLog`, `Notification`, `IdempotencyRecord`), DRF endpoints (`/api/v1/*`), session+CSRF auth, `select_for_update()` scheduling engine, CP-5 capacity reduction policy, and Django Channels + Redis WebSockets (`/ws/live/`) remain intact.
- **Local Runtime:** Redis (`127.0.0.1:6379`), Daphne ASGI (`127.0.0.1:8000`), and Vite (`127.0.0.1:5173`) are active with seeded SQLite development DB (`test_unit_only.sqlite3`); PostgreSQL 16 remains unverified locally until installed.
