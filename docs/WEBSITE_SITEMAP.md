# Website Sitemap & Information Architecture

**Project:** `VolunteerConnect - Live Shift Planner`  
**Design Direction:** Hybrid (Premium Light Public Site + Premium Dark Authenticated Dashboards)  

---

## 1. Sitemap Overview

```mermaid
flowchart LR
    Public["Public Website (Light Theme)\n/, /about, /events, /events/:id,\n/how-it-works, /contact, /login, /register"]
    Auth["Role-Based Entry Router (/app)"]
    Vol["Volunteer Portal (/app/volunteer/*)"]
    Org["Organizer Portal (/app/organizer/*)"]
    ZL["Zone Lead Portal (/app/zone/*)"]
    Adm["Admin Command Center (/app/admin/*)"]

    Public --> Auth
    Auth -->|VOLUNTEER| Vol
    Auth -->|ORGANIZER| Org
    Auth -->|ZONE_LEAD| ZL
    Auth -->|ADMIN| Adm
```

---

## 2. Public Website (Premium Light Theme)

| Route | Purpose | Key Components | Primary Actions | Permissions | Data Requirements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` (Home) | Cinematic landing showcase introducing VolunteerConnect and live community impact. | Hero with live shift ticker, editorial problem/solution section, featured events carousel, role preview tabs, CTA footer. | Navigate to Explore Events, Login, or Register. | Public (Unauthenticated & Authenticated). | Featured `Event` summaries (public fields only), aggregate live vacancy count. |
| `/about` | Mission, organization overview, and platform reliability standards. | Editorial story blocks, impact counters, transparency commitment (privacy-first). | Navigate to How It Works or Register. | Public. | Static content + aggregate public stats. |
| `/events` | Public catalog of upcoming published events with server-side search & filters. | Search bar, category/date/availability filters, event grid, empty state. | Filter events, open Event Details. | Public. | Paginated `Event` list (`status=PUBLISHED`), zone count, total open vacancies. |
| `/events/:id` | Detailed event showcase with zones and live shift vacancy preview. | Event banner, description, zone breakdown, shift schedule preview, live vacancy indicator. | Sign up for shift (redirects to `/login` if guest, or triggers signup if authenticated Volunteer). | Public (read-only); Signup requires `VOLUNTEER`. | `Event` detail, `Zone` list, `Shift` list (`status=PUBLISHED`) with live `vacancies`. |
| `/how-it-works` | Step-by-step explanation of role workflows and conflict-free scheduling. | Scroll-triggered timeline, role comparison cards, FAQ accordion. | Register as Volunteer or Coordinator. | Public. | Static structured content. |
| `/contact` | Support and organization onboarding inquiry page. | Validated contact form, organization hours, synthetic demo notice. | Submit inquiry (rate-limited). | Public. | Form submission endpoint (no PII storage beyond minimal contact fields). |
| `/login` | Role-based entry screen (`FR-01`) with secure session authentication. | Email/username + password form, CSRF token, validation feedback, demo-role quick-fill (dev/seed mode only). | Authenticate and route to role dashboard. | Public (Guest). | Auth session API (`POST /api/v1/auth/login/`). |
| `/register` | Account creation with role selection (`Volunteer` or `Organizer` request). | Minimal synthetic fields (name, email, password, requested role), inline validation. | Create account (`VOLUNTEER` or pending `ORGANIZER`). | Public (Guest). | Registration API (`POST /api/v1/auth/register/`). |

---

## 3. Volunteer Portal (Premium Dark Theme — `/app/volunteer/*`)

| Route | Purpose | Key Components | Primary Actions | Permissions | Data Requirements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/app/volunteer` (Dashboard) | Personal command center showing upcoming shifts, live status, and alerts. | Live status bar (`Last updated`), KPI cards (Upcoming, Completed Hours, Alerts), Next Shift card, Recent Notifications. | Quick withdraw, view shift details, acknowledge alerts. | `VOLUNTEER` (approved). | Own `Signup`s, upcoming `Shift`s, unread `Notification`s. |
| `/app/volunteer/explore` | Searchable, live-updating shift marketplace with conflict detection. | Server-side search/filter bar (Event, Zone, Date, Open Only), Shift table/cards with live vacancy badge, Overlap warning badge. | Sign up for shift (with `Idempotency-Key`), inspect conflict reason. | `VOLUNTEER`. | `Shift`s (`PUBLISHED`), own `CONFIRMED` shifts for client/server overlap indicators. |
| `/app/volunteer/calendar` | Visual schedule of confirmed shifts and available opportunities. | Day/Week/Month calendar grid, shift blocks color-coded by status, conflict highlight. | View shift drawer, withdraw from shift. | `VOLUNTEER`. | Own `Signup`s + `Shift` timestamps. |
| `/app/volunteer/registrations` | Full history of active, withdrawn, and rejected signups. | Status filter tabs, tabular list, empty state, withdrawal confirmation modal. | Withdraw from upcoming shift (`PATCH/POST`), retry failed action. | `VOLUNTEER` (own records only). | Own `Signup` records with `Shift` & `Zone` metadata. |
| `/app/volunteer/attendance` | Personal check-in status and verified participation log. | Attendance status list (`EXPECTED`, `CHECKED_IN`, `COMPLETED`, `NO_SHOW`), timestamps. | View verified attendance record. | `VOLUNTEER` (own records only). | Own `Attendance` records. |
| `/app/volunteer/notifications` | Persistent feed of schedule changes, capacity alerts, and announcements. | Unread/All filter, notification cards, mark-all-read action. | Mark single/all notifications as read. | `VOLUNTEER` (own notifications). | Own `Notification` & relevant `Announcement` records. |
| `/app/volunteer/profile` | Manage minimal synthetic profile and availability notes. | Profile form (display name, skills, availability), approval status badge. | Update profile fields (cannot self-escalate role). | `VOLUNTEER` (own profile). | Own `User` + `Volunteer` profile. |

---

## 4. Organizer Portal (Premium Dark Theme — `/app/organizer/*`)

| Route | Purpose | Key Components | Primary Actions | Permissions | Data Requirements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/app/organizer` (Dashboard) | Live operational overview of owned events, fill rates, and urgent alerts. | Live KPI strip, Fill-Rate chart, Critical/Over-Capacity alerts, Recent Audit activity. | Jump to shift/zone management, broadcast announcement. | `ORGANIZER` (or `ADMIN`). | Owned `Event`s, aggregate `Shift` capacity/confirmed counts, `AuditLog` slice. |
| `/app/organizer/events` | Create, edit, publish, and archive events. | Event table with server-side search/status filter, Create/Edit drawer. | Create/Update/Publish/Cancel `Event`. | `ORGANIZER` (owned events). | Owned `Event` records. |
| `/app/organizer/shifts` | Manage shifts, capacities, and publication states. | Shift table (live `confirmed/capacity`), Capacity editor modal (with CP-5 over-capacity warning), Create Shift form. | Create, Edit, Publish, Cancel, Adjust Capacity. | `ORGANIZER` (owned events). | `Shift`s + `Zone`s for owned events. |
| `/app/organizer/volunteers` | View volunteer roster, approve pending volunteer/zone-lead assignments. | Volunteer table, filter by approval/skill, roster drawer. | Approve/suspend volunteer participation, assign to shift (validated). | `ORGANIZER` (for event roster). | `Volunteer`s, `Signup`s for owned events. |
| `/app/organizer/calendar` | Master scheduling calendar across all zones of an event. | Multi-zone timeline calendar, capacity heat indicators, conflict flags. | Reschedule shift, inspect overlap impact. | `ORGANIZER`. | `Shift`s & `Zone`s for owned events. |
| `/app/organizer/attendance` | Monitor and override attendance across event zones. | Filterable attendance table by zone/shift/status, bulk status update. | Mark `CHECKED_IN` / `COMPLETED` / `NO_SHOW`. | `ORGANIZER`. | `Attendance` records for owned events. |
| `/app/organizer/announcements` | Publish targeted updates to event or zone volunteers. | Announcement composer (Event/Zone scope, priority), sent history. | Create & broadcast `Announcement`. | `ORGANIZER`. | `Announcement`s for owned events. |
| `/app/organizer/analytics` | Operational metrics: fill rate, no-show rate, zone utilization. | Clean SVG/Recharts visualizations, CSV export (protected). | Filter by event/date range, export summary. | `ORGANIZER`. | Aggregated `Shift`, `Signup`, `Attendance` metrics. |

---

## 5. Zone Lead Portal (Premium Dark Theme — `/app/zone/*`)

| Route | Purpose | Key Components | Primary Actions | Permissions | Data Requirements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/app/zone` (Dashboard) | Live command view for assigned zone(s) only. | Live headcount gauge, active shift status, incoming volunteer check-ins. | Open attendance check-in, post zone update. | `ZONE_LEAD`. | Assigned `Zone`s, active `Shift`s, live `Attendance`. |
| `/app/zone/management` | Inspect zone details, capacity, and current staffing levels. | Zone summary cards, shift staffing breakdown. | Request capacity review (or update zone notes). | `ZONE_LEAD` (assigned zones). | Assigned `Zone`s + `Shift`s. |
| `/app/zone/calendar` | Time-ordered view of shifts within assigned zones. | Zone calendar grid, shift detail drawer. | Inspect shift roster. | `ZONE_LEAD` (assigned zones). | `Shift`s in assigned `Zone`s. |
| `/app/zone/coordination` | Coordinate confirmed volunteers in the zone. | Volunteer roster list, contact/skill tags, status badges. | Flag no-show or request backup. | `ZONE_LEAD` (assigned zones). | `Signup`s (`CONFIRMED`) for assigned `Zone`s. |
| `/app/zone/attendance` | Primary on-ground check-in/check-out console. | Fast filter/search, one-click Check-In / Complete / No-Show buttons. | Update `Attendance.status` (creates `AuditLog`). | `ZONE_LEAD` (assigned zones). | `Attendance` records for assigned `Zone`s. |
| `/app/zone/announcements` | Send urgent operational alerts to volunteers in assigned zones. | Zone-scoped announcement form, history list. | Publish `Announcement` to assigned zone. | `ZONE_LEAD` (assigned zones). | `Announcement`s for assigned `Zone`s. |

---

## 6. Administrator Command Center (Premium Dark Theme — `/app/admin/*`)

| Route | Purpose | Key Components | Primary Actions | Permissions | Data Requirements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/app/admin` (Command Center) | System-wide real-time health, active events, and anomaly overview. | Global KPI cards, WebSocket/Redis status, recent critical `AuditLog` stream. | Navigate to any oversight module. | `ADMIN`. | System-wide aggregates + recent `AuditLog`. |
| `/app/admin/users` | Manage all user accounts and activation status. | Server-side searchable user table, status badges. | Activate/deactivate user, inspect profile. | `ADMIN`. | All `User` & `Volunteer` records. |
| `/app/admin/roles` | Approve pending role requests and assign `VOLUNTEER` / `ORGANIZER` / `ZONE_LEAD` / `ADMIN`. | Pending role queue, role assignment modal. | Approve/reject role change (writes `AuditLog`). | `ADMIN`. | `User` role fields + approval requests. |
| `/app/admin/events` | Global oversight of all events across all organizers. | Filterable global event table. | Edit, suspend, or archive any `Event`. | `ADMIN`. | All `Event` records. |
| `/app/admin/shifts` | Global shift oversight, capacity intervention, and conflict resolution. | Global shift table with over-capacity/conflict flags. | Override shift capacity/status with mandatory audit reason. | `ADMIN`. | All `Shift` records. |
| `/app/admin/live-activity` | Real-time stream of system mutations and WebSocket events. | Live-updating event feed with actor, action, and timestamp. | Pause/resume stream, filter by event/severity. | `ADMIN`. | Live WebSocket admin channel + recent `AuditLog`. |
| `/app/admin/audit-logs` | Immutable compliance & debugging ledger (`FR-07`). | Filterable table (actor, action, model, result, date range), JSON diff viewer (`old_state` vs `new_state`). | Filter, inspect diff, export audit log. | `ADMIN` (read-only; no user can edit/delete). | `AuditLog` table. |
| `/app/admin/analytics` | Platform-wide utilization, concurrency conflict rate, and attendance trends. | Multi-series charts, conflict/rejection metrics. | Filter by date/event. | `ADMIN`. | Platform-wide aggregated metrics. |
| `/app/admin/settings` | Configure operational defaults (e.g., default idempotency TTL, WS heartbeat interval). | Safe configuration form (no secret keys exposed). | Update non-secret system settings. | `ADMIN`. | `SystemSetting` config / environment status. |
