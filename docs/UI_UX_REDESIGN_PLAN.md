# UI/UX Redesign Plan — VolunteerConnect

**Design Inspiration:** Structured SaaS conversion & storytelling hierarchy (hero product preview, problem/solution contrast, role-specific audience tabs, interactive product showcase, walkthrough, FAQ, final CTA), executed with VolunteerConnect's **Hybrid Light/Dark** visual identity.

---

## 1. Design System Architecture (`src/components/ui/`)
- **Tokens:** Light public (`#FFFFFF`, `#F8FAFC`, `#0F172A`, `#2563EB`) and Dark app (`#0B1120`, `#111827`, `#1E293B`, `#3B82F6`, `#14B8A6`).
- **Shared Primitives:** `Button` (primary, secondary, outline, ghost, danger), `Badge` (live, success, warning, danger, neutral), `Modal` (accessible focus-managed dialog), `DataTable` wrapper, `FormField` inputs/selects.

---

## 2. 14-Section Public Website (`LandingPage.tsx` + `PublicLayout.tsx`)
1. **Navigation:** Sticky light header with anchor links (`Platform`, `Live Planner`, `Events`, `FAQ`), Sign In & Get Started CTAs.
2. **Hero:** Left editorial value prop + CTAs; Right **interactive live product-interface preview** (real published shifts & live vacancy bars from `/api/v1/shifts/`).
3. **Platform Overview:** Concise operational metrics & architecture strip (4 Roles, 7 Core Entities, Atomic Concurrency, Sub-Second WebSockets).
4. **Problem & Solution:** Asymmetric two-column contrast (Manual Spreadsheets / Overlapping Shifts / Phantom Headcounts vs. VolunteerConnect's Atomic Locking & Live Channels).
5. **Four-Role Ecosystem:** Interactive role switcher (`Volunteer`, `Organizer`, `Zone Lead`, `Administrator`) showing tailored permissions, workflows, and portal preview.
6. **How It Works:** 3-step horizontal timeline (Publish & Zone -> Conflict-Free Signup -> Live Check-In & Audit).
7. **Live Shift Planner Showcase:** Embedded interactive `LiveShiftPlanner` widget connected to real `/api/v1/events/`, `/api/v1/zones/`, `/api/v1/shifts/` (clearly labeled when in public read-only preview mode).
8. **Event Discovery Preview:** Curated live event cards linking to `/events` and `/events/:id`.
9. **Coordination & Analytics:** Visual fill-rate & audit accountability breakdown.
10. **Platform Features:** Structured 6-capability technical grid (Idempotency, CP-5 Capacity Guard, Server RBAC, Immutable AuditLog, Stale-State Banner, Minimal Synthetic Privacy).
11. **Product Walkthrough:** Interactive 4-tab UI walkthrough across Volunteer, Organizer, Zone Lead, and Admin workflows.
12. **FAQ:** Accessible accordion answering scheduling, concurrency, privacy, and role-approval questions.
13. **Final CTA:** High-contrast conversion band for Volunteers and Organizers.
14. **Structured Footer:** Multi-column navigation, SRS 10 compliance summary, and stack attribution.

---

## 3. Shared Interactive Live Shift Planner (`src/components/LiveShiftPlanner.tsx`)
- **Views:** `Week` (7-day column schedule grid) & `Month` (calendar grid with shift pills).
- **Controls:** Event selector, Zone selector, Live WS status badge.
- **Shift Cards:** Title, `shift_code`, Start–End time, capacity progress bar (`confirmed_count / capacity`), `OVER CAPACITY (CP-5)` badge when applicable, signup status (`CONFIRMED`), and conflict warning (`OVERLAPPING_SHIFT` check via `/signups/check-conflict/{id}/` for Volunteers).
- **Shift Detail Panel:** Slide-over/modal showing full zone, event, vacancies, conflict status, and real `Sign Up` / `Withdraw` / `Adjust Capacity` actions.

---

## 4. Four Complete Role Dashboards
- **Volunteer (`/app/volunteer/*`):** Overview, Explore Events, My Shifts, Schedule (Live Shift Planner), Attendance, Announcements, Profile.
- **Organizer (`/app/organizer/*`):** Overview, Event Management, Shift Management (+ Zone Creation), Volunteer Roster, Capacity Monitoring, Attendance, Announcements.
- **Zone Lead (`/app/zone/*`):** Zone Overview, Assigned Shifts, Volunteer Roster, Attendance Management, Zone Announcements, Live Updates.
- **Administrator (`/app/admin/*`):** Platform Overview, User Management, Role Management, Event Management, Zone Management, Analytics, Audit Logs, System Activity.
