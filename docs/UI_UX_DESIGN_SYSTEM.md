# UI/UX Design System — Hybrid Architecture

**Project:** `VolunteerConnect - Live Shift Planner`  
**Frontend Stack:** React + Vite + TypeScript + Tailwind CSS + shadcn/ui (Radix UI)  
**Visual Direction:** Hybrid (Premium Light Public Website + Premium Dark Authenticated Dashboards)  

---

## 1. Design Philosophy & Anti-Patterns

- **Public Website:** Editorial clarity, generous whitespace, crisp light surfaces, electric blue (`#2563EB`) focal accents, cinematic event photography.
- **Authenticated Dashboards:** Enterprise SaaS command center inspired by Linear, Vercel, and Stripe—midnight navy (`#0B1120`) canvas, high-contrast tabular data, subtle 1px borders (`#1E293B`), teal (`#14B8A6`) live/success indicators, zero decorative fluff.
- **Strict Anti-Patterns:** No rainbow gradients, no heavy glassmorphism/blur stacks, no repetitive uniform card grids where tables or timelines belong, no oversized decorative blobs.

---

## 2. Color Tokens (CSS Custom Properties)

### 2.1 Public Light Theme (`data-theme="public-light"`)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FFFFFF` | Primary page background |
| `--bg-subtle` | `#F8FAFC` | Alternating sections, event showcase bands |
| `--bg-surface` | `#F1F5F9` | Cards, input backgrounds |
| `--border-default` | `#E2E8F0` | Hairline dividers, card borders |
| `--text-primary` | `#0F172A` | Headings & primary copy |
| `--text-secondary` | `#475569` | Captions, metadata |
| `--accent-primary` | `#2563EB` | Electric Blue CTAs, active links |
| `--accent-hover` | `#1D4ED8` | Button hover state |

### 2.2 Authenticated Dark Theme (`data-theme="app-dark"`)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#0B1120` | Midnight Navy dashboard shell |
| `--bg-surface` | `#111827` | Deep Blue panels, tables, sidebar |
| `--bg-elevated` | `#1E293B` | Modals, dropdowns, hover rows |
| `--border-default` | `#1F2937` | 1px crisp structural borders |
| `--text-primary` | `#F8FAFC` | Primary headings & data values |
| `--text-secondary` | `#94A3B8` | Labels, timestamps, table headers |
| `--accent-primary` | `#3B82F6` | Electric/Metallic Blue primary actions |
| `--status-live` | `#14B8A6` | Teal: Live WebSocket connected, Confirmed, Checked In |
| `--status-warning` | `#F59E0B` | Amber: Stale/Reconnecting, Over-Capacity Alert |
| `--status-danger` | `#EF4444` | Red: Overlap Conflict, Disconnected, Rejected |

---

## 3. Typography & Spacing Scale

- **Display / Editorial Font:** `Plus Jakarta Sans` (weights 600, 700) — public hero & section headings.
- **UI / Body Font:** `Inter` (weights 400, 500, 600) — clean legibility across forms, tables, and navigation.
- **Data / Monospace Font:** `JetBrains Mono` (weights 400, 500) — shift codes (`SHF-0001`), timestamps (`Last updated: 14:32:05`), capacity counters (`4/5`), and `AuditLog` JSON diffs.
- **Spacing Grid:** Base `4px` unit (`4, 8, 12, 16, 24, 32, 48, 64px`). Dashboard cards use `16px–20px` padding; public sections use `64px–96px` vertical rhythm.

---

## 4. Layout & Grid System

- **Public Site:** `max-w-7xl` (`1280px`) centered container, 12-column responsive CSS grid, sticky top navbar (`64px`).
- **Dashboard Shell:** Fixed `240px` left sidebar (collapsible to `64px` on tablet, drawer on mobile), `56px` top status bar containing:
  - Current Role Badge (`VOLUNTEER` / `ORGANIZER` / `ZONE_LEAD` / `ADMIN`)
  - **Live Connection & Freshness Pill:** `● Live • Last updated 14:32:05` (or `● Disconnected • Data may be stale` with manual Retry button per `FR-04` & `FR-06`)
  - Notification Bell with unread count badge

---

## 5. Core Component Specifications (shadcn/ui + Custom)

| Component | Behavior & States |
| :--- | :--- |
| **Buttons** | Primary (Electric Blue), Secondary (Outline), Destructive (Red), Ghost. Loading spinner + disabled state during `Idempotency-Key` in-flight requests to prevent double-clicks. |
| **Forms** | React Hook Form + Zod validation. Inline field errors + server-side `400`/`409` banner mapping. |
| **Data Tables** | Server-side pagination, sorting, and search (`FR-06`). Tabular numerals (`font-variant-numeric: tabular-nums`) for live capacities. |
| **Modals / Drawers** | Radix `Dialog` / `Sheet` for Capacity Edit (with CP-5 over-capacity warning banner) and Shift Details. Focus-trapped, `Esc` to close. |
| **Required SRS States (`FR-06`)** | Dedicated `<EmptyState />`, `<PermissionDeniedState />` (`403` with role explanation), and `<DisconnectedBanner />` (explaining stale data and auto-retry countdown). |
| **Notifications** | Toast alerts (`sonner`) for live conflict/signup feedback + persistent Notification Drawer. |
| **Charts** | Clean SVG / `recharts` area & bar charts (fill rate by zone, attendance breakdown) using Midnight Navy & Electric Blue/Teal palette. |
| **Calendar** | Custom accessible Day/Week schedule grid highlighting confirmed shifts (Teal), open shifts (Blue), and time-overlap conflicts (Red dashed border). |

---

## 6. Responsive Breakpoints & Accessibility (WCAG 2.1 AA)

- **Breakpoints:** `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`), `2xl` (`1536px`). Tables collapse to structured summary rows on `<768px`.
- **Accessibility:** Minimum `4.5:1` text contrast in both light and dark themes; full keyboard navigation (`Tab`, `Enter`, `Space`, `Esc`); visible `2px` Electric Blue focus rings; `aria-live="polite"` on live vacancy counters and connection status banners.
