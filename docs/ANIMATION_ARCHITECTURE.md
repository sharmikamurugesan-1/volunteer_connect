# Animation Architecture

**Project:** `VolunteerConnect - Live Shift Planner`  
**Libraries:** GSAP + ScrollTrigger, Lenis, Motion (Framer Motion), CSS Transitions, Three.js / React Three Fiber (selective)  

---

## 1. Guiding Principle: Purposeful Motion Only

Animations must **clarify state changes and spatial hierarchy**—never delay user actions, block rapid shift signups, or obscure live vacancy updates.
- **Public Website:** Smooth editorial storytelling (Lenis + GSAP + ScrollTrigger).
- **Authenticated Dashboards:** Crisp, sub-250ms state transitions (Motion + CSS) so coordinators can act immediately.

---

## 2. Choreography Plan by Surface

| Surface / Feature | Library | Animation Specification | Business Value |
| :--- | :--- | :--- | :--- |
| **Public Landing Hero** | GSAP + Three.js (optional) | Staggered editorial headline reveal (`y: 24 -> 0`, `opacity: 0 -> 1`, `0.6s`, `power3.out`). Optional subtle Three.js/R3F ambient network mesh in hero background (lazy-loaded, capped at 30fps on low-power devices). | Establishes commercial SaaS craft without blocking CTA interaction. |
| **Scroll Storytelling** | Lenis + GSAP ScrollTrigger | Smooth inertia scrolling (`Lenis`) synced with `ScrollTrigger` for the "How It Works" 3-step conflict-prevention timeline and problem/solution split. | Guides visitors through overlapping-shift problem vs. live solution. |
| **Event Showcases** | Motion + CSS | Subtle image scale (`1.0 -> 1.03`) and border highlight on hover (`200ms ease-out`). | Tactile feedback on event cards. |
| **Dashboard Transitions** | Motion (`AnimatePresence`) | Subtle `150ms` fade + `4px` vertical slide when switching portal routes; no blocking page loaders. | Keeps navigation crisp and responsive. |
| **Live Vacancy & Capacity Updates** | CSS Keyframes + Motion | When a WebSocket `shift.updated` event changes `vacancies`, the numeric badge performs a `300ms` Teal/Amber pulse highlight (`tabular-nums`). | Immediately draws the coordinator's eye to live headcount changes during 2-browser demos. |
| **Interactive Calendar** | Motion (`layoutId`) | Smooth pill transition between Day/Week views; slide-over shift detail drawer (`220ms`). | Preserves spatial context while inspecting shifts. |
| **Analytics Charts** | Recharts + CSS | Initial `400ms` bar/area draw-in on mount; disabled on live data ticks to prevent jitter. | Clean data presentation. |
| **Notification Interactions** | Motion | Slide-in toast from top-right (`200ms`); smooth height collapse when marking notifications as read. | Non-intrusive real-time awareness. |

---

## 3. Performance & Reduced-Motion Requirements

1. **GPU-Composited Properties Only:** Animate only `transform` and `opacity` (never `width`, `height`, `top`, `left`, or `box-shadow` in loops).
2. **Strict `prefers-reduced-motion` Support:**
   - Wrap Motion in `<MotionConfig reducedMotion="user">`.
   - Disable Lenis smooth-scroll hijacking and GSAP scroll-scrubbing when `window.matchMedia('(prefers-reduced-motion: reduce)').matches` is true.
   - Completely unmount/skip Three.js canvas under `prefers-reduced-motion` or low-memory mobile devices.
3. **Cleanup:** All GSAP `ScrollTrigger` instances and `Lenis` RAF loops are cleaned up inside React `useEffect` return hooks to prevent memory leaks.
