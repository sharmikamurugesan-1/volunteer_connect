import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Layers,
  Lock,
  MapPin,
  QrCode,
  Radio,
  ShieldCheck,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  AnimatedCounter,
  HoverCard,
  ScrollProgressBar,
  prefersReducedMotion,
  useLenisSmoothScroll,
} from "@/components/MotionPrimitives";
import { LiveShiftPlanner } from "@/components/LiveShiftPlanner";
import { Badge, SectionHeader } from "@/components/ui/Primitives";
import type { EventItem, PaginatedResponse, ShiftItem, ZoneItem } from "@/types/domain";

gsap.registerPlugin(ScrollTrigger);

const ROLE_ECOSYSTEM = [
  {
    key: "VOLUNTEER",
    title: "Volunteer",
    tagline: "Conflict-free shift discovery & instant confirmation",
    bullets: [
      "Browse published events and filter shifts by zone or availability",
      "Real-time overlap detection blocks accidental double-booking",
      "Idempotent signups & instant withdrawal with live vacancy updates",
    ],
  },
  {
    key: "ORGANIZER",
    title: "Organizer",
    tagline: "Multi-zone scheduling & CP-5 capacity governance",
    bullets: [
      "Publish events, zones, and time-bounded shifts with strict capacity caps",
      "Adjust capacities safely mid-event without losing confirmed rosters",
      "Broadcast event-wide announcements and monitor live fill rates",
    ],
  },
  {
    key: "ZONE_LEAD",
    title: "Zone Lead",
    tagline: "On-ground roster coordination & live attendance",
    bullets: [
      "Scoped strictly to assigned zones for focused operational control",
      "Mark CHECKED_IN, COMPLETED, or NO_SHOW in real time via QR or roster",
      "Send urgent zone-level announcements to active volunteers",
    ],
  },
  {
    key: "ADMINISTRATOR",
    title: "Administrator",
    tagline: "Platform governance, role approvals & immutable audit ledger",
    bullets: [
      "Approve Organizer and Zone Lead role requests with audit attribution",
      "Inspect immutable AuditLog entries for every accepted & rejected action",
      "Monitor system-wide events, shifts, and live WebSocket activity",
    ],
  },
];

const FAQS = [
  {
    q: "How does VolunteerConnect prevent two volunteers from taking the final slot simultaneously?",
    a: "All signups execute inside a database transaction using canonical row-level locking (select_for_update) and Idempotency-Key tracking. Exactly one request commits; the racing request receives a structured 409 SHIFT_FULL response.",
  },
  {
    q: "What happens if an Organizer reduces a shift's capacity after volunteers have already signed up?",
    a: "Under the CP-5 policy, existing confirmed registrations are preserved, the shift is flagged as OVER CAPACITY, new signups are blocked, an AuditLog entry is recorded, and affected users are notified.",
  },
  {
    q: "Can a Volunteer access Organizer or Administrator APIs directly?",
    a: "No. Every REST endpoint and Django Channels WebSocket group enforces server-side role and object-level permissions, returning 403 Forbidden on unauthorized requests.",
  },
  {
    q: "What personal data is collected from Volunteers?",
    a: "Only minimal synthetic/operational fields (display name, skills summary, availability notes). Aadhaar, health details, financial details, and personal home addresses are strictly excluded.",
  },
];

function SplitTextLine({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span aria-label={text} className={`block overflow-hidden ${className}`}>
      {text.split(" ").map((word, wi) => (
        <span key={`${word}-${wi}`} aria-hidden="true" className="inline-block mr-[0.22em] whitespace-nowrap">
          {word.split("").map((char, ci) => (
            <span key={`${char}-${ci}`} className="hero-char inline-block">
              {char}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

function EventEditorialArt({ index }: { index: number }) {
  if (index % 3 === 0) {
    return (
      <svg viewBox="0 0 320 120" className="h-full w-full opacity-60" aria-hidden="true">
        <defs>
          <pattern id="grid-a" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(201,244,90,0.18)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="320" height="120" fill="url(#grid-a)" />
        <rect x="24" y="28" width="64" height="40" rx="6" fill="#183522" stroke="#C9F45A" strokeOpacity="0.45" />
        <rect x="104" y="20" width="90" height="56" rx="6" fill="#183522" stroke="#C9F45A" strokeOpacity="0.65" />
        <rect x="210" y="34" width="84" height="36" rx="6" fill="#102719" stroke="#C9F45A" strokeOpacity="0.35" />
        <circle cx="149" cy="48" r="10" fill="#C9F45A" fillOpacity="0.25" stroke="#C9F45A" />
      </svg>
    );
  }
  if (index % 3 === 1) {
    return (
      <svg viewBox="0 0 320 120" className="h-full w-full opacity-65" aria-hidden="true">
        <path d="M 16 90 Q 90 25, 165 65 T 304 30" fill="none" stroke="#C9F45A" strokeWidth="2.5" strokeDasharray="5 5" />
        <circle cx="16" cy="90" r="5" fill="#C9F45A" />
        <circle cx="165" cy="65" r="6" fill="#09180F" stroke="#C9F45A" strokeWidth="2.5" />
        <circle cx="304" cy="30" r="5" fill="#C9F45A" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 120" className="h-full w-full opacity-60" aria-hidden="true">
      <circle cx="160" cy="60" r="46" fill="none" stroke="rgba(201,244,90,0.22)" strokeWidth="1.5" />
      <circle cx="160" cy="60" r="28" fill="none" stroke="rgba(201,244,90,0.45)" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="160" cy="60" r="8" fill="#C9F45A" />
    </svg>
  );
}

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { user } = useAuth();
  const [activeRoleIdx, setActiveRoleIdx] = useState(0);
  const [selectedZoneIdx, setSelectedZoneIdx] = useState(0);
  const [copilotPromptIdx, setCopilotPromptIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  useLenisSmoothScroll(true);

  const { data: eventsData } = useQuery({
    queryKey: ["public-featured-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/?page_size=3")).data,
  });

  const { data: heroShiftsData } = useQuery({
    queryKey: ["public-hero-shifts"],
    queryFn: async () => (await api.get<PaginatedResponse<ShiftItem>>("/shifts/?page_size=6")).data,
  });

  const { data: zonesData } = useQuery({
    queryKey: ["public-zones"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/?page_size=6")).data,
  });

  const copilotPrompts = [
    "Show understaffed shifts",
    "Show CP-5 over capacity shifts",
    "Show missing check-ins",
  ];

  const copilotMutation = useMutation({
    mutationFn: async (query: string) =>
      (await api.post("/analytics/copilot/query/", { query })).data as {
        summary: string;
        results: Record<string, unknown>[];
      },
  });

  useEffect(() => {
    if (prefersReducedMotion() || !rootRef.current) return;
    const ctx = gsap.context(() => {
      // Split-text character entrance
      gsap.from(".hero-char", {
        y: 28,
        duration: 0.5,
        stagger: 0.018,
        ease: "power3.out",
        clearProps: "transform",
      });
      gsap.from(".hero-stagger", {
        y: 16,
        duration: 0.5,
        stagger: 0.07,
        delay: 0.15,
        ease: "power3.out",
        clearProps: "transform",
      });
      // Parallax hero backdrop
      gsap.to(".hero-parallax-bg", {
        yPercent: 18,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero-section",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
      // Image/card clip-path reveal on scroll (only when cards are mounted)
      if (document.querySelector(".event-clip-card") && document.querySelector(".events-reveal-grid")) {
        gsap.from(".event-clip-card", {
          clipPath: "inset(10% 0% 0% 0%)",
          y: 18,
          duration: 0.55,
          stagger: 0.1,
          ease: "power2.out",
          clearProps: "transform,clipPath",
          scrollTrigger: {
            trigger: ".events-reveal-grid",
            start: "top 86%",
            once: true,
          },
        });
      }
      // Desktop pinned scroll storytelling
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        ScrollTrigger.create({
          trigger: ".pinned-story-section",
          start: "top 96px",
          end: "bottom 75%",
          pin: ".pinned-story-left",
          pinSpacing: false,
        });
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const featured = eventsData?.results.slice(0, 3) ?? [];
  const heroShifts = heroShiftsData?.results.slice(0, 3) ?? [];
  const allShifts = heroShiftsData?.results ?? [];
  const zones = zonesData?.results ?? [];
  const activeRole = ROLE_ECOSYSTEM[activeRoleIdx];
  const activeZone = zones[selectedZoneIdx] ?? zones[0];

  const totalCap = allShifts.reduce((acc, s) => acc + s.capacity, 0);
  const totalConf = allShifts.reduce((acc, s) => acc + s.confirmed_count, 0);
  const fillPct = totalCap > 0 ? Math.round((totalConf / totalCap) * 100) : 0;

  return (
    <div ref={rootRef} className="bg-[#09180F] text-[#F2F0D9]">
      <ScrollProgressBar />

      {/* 1. CINEMATIC HERO */}
      <section className="hero-section relative min-h-[88vh] flex items-center overflow-hidden border-b border-[rgba(201,244,90,0.16)] py-16 sm:py-24">
        {/* Layered Parallax Civic Grid Backdrop */}
        <div
          aria-hidden="true"
          className="hero-parallax-bg pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_20%,rgba(201,244,90,0.16),transparent_48%),linear-gradient(180deg,#09180F_0%,#102719_100%)]"
        />
        <svg
          aria-hidden="true"
          className="hero-parallax-bg pointer-events-none absolute inset-0 h-full w-full opacity-20"
        >
          <defs>
            <pattern id="hero-topo" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(201,244,90,0.22)" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#hero-topo)" />
        </svg>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6">
            <div className="hero-stagger inline-flex items-center gap-2 rounded-full border border-[rgba(201,244,90,0.3)] bg-[#183522] px-3.5 py-1 font-mono-code text-[11px] font-semibold uppercase tracking-wider text-[#C9F45A]">
              <Radio className="h-3.5 w-3.5" />
              Live Shift Planner • Cybernaut SRS 10
            </div>
            <h1 className="mt-6 font-display text-6xl sm:text-7xl lg:text-8xl font-extrabold uppercase leading-[0.9] tracking-tight">
              <SplitTextLine text="MAKE EVERY" className="text-[#F2F0D9]" />
              <SplitTextLine text="SHIFT COUNT." className="text-[#C9F45A]" />
            </h1>
            <p className="hero-stagger mt-6 max-w-xl text-base sm:text-lg leading-relaxed text-[#C1CBB9]">
              Discover opportunities. Coordinate teams. Eliminate overlapping assignments and stale headcounts with
              atomic locking and real-time Django Channels updates.
            </p>
            <div className="hero-stagger mt-8 flex flex-wrap items-center gap-3.5">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  to="/events"
                  className="inline-flex items-center gap-2 rounded-full bg-[#C9F45A] px-7 py-3.5 text-sm font-bold text-[#09180F] hover:bg-[#B6DC51] transition-colors"
                >
                  Explore Events
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </motion.div>
              <a
                href="#live-planner"
                className="inline-flex items-center gap-2 rounded-full border border-[rgba(201,244,90,0.35)] bg-[#09180F]/50 px-6 py-3.5 text-sm font-semibold text-[#F2F0D9] hover:bg-[#183522] transition-colors"
              >
                Live Shift Planner
              </a>
            </div>
            <div className="hero-stagger mt-8 flex flex-wrap gap-6 text-xs text-[#A6B49D] font-mono-code">
              <span>• 4 ROLE PORTALS</span>
              <span>• ZERO OVERLAP GUARANTEE</span>
              <span>• REDIS WEBSOCKETS</span>
            </div>
          </div>

          {/* Floating Live Planner Panel */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2 }}
            className="lg:col-span-6"
          >
            <div className="rounded-2xl border border-[rgba(201,244,90,0.28)] bg-[#102719]/95 p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[rgba(201,244,90,0.16)] pb-3.5 mb-4">
                <div>
                  <div className="font-mono-code text-[10px] uppercase tracking-widest text-[#C9F45A]">
                    FLOATING LIVE PLANNER
                  </div>
                  <div className="text-sm font-bold text-[#F2F0D9]">Real-Time Vacancy Feed</div>
                </div>
                <Badge tone="live">
                  <Radio className="h-3 w-3" /> LIVE
                </Badge>
              </div>
              <div className="space-y-2.5">
                {heroShifts.length === 0 ? (
                  <div className="rounded-xl border border-[rgba(201,244,90,0.14)] bg-[#09180F] p-4 text-xs text-[#A6B49D]">
                    Connect backend or run <code className="font-mono-code text-[#C9F45A]">seed_data</code> to stream live shifts.
                  </div>
                ) : (
                  heroShifts.map((sh) => (
                    <div
                      key={sh.id}
                      className="flex items-center justify-between rounded-xl border border-[rgba(201,244,90,0.14)] bg-[#09180F] px-4 py-3 hover:border-[#C9F45A]/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-code text-[11px] text-[#C9F45A]">
                          {sh.shift_code} • {sh.zone_name}
                        </div>
                        <div className="text-sm font-semibold text-[#F2F0D9] truncate">{sh.title}</div>
                      </div>
                      <div className="text-right shrink-0 pl-3">
                        <div className="font-mono-code text-xs font-bold text-[#C9F45A]">
                          {sh.vacancies} / {sh.capacity} open
                        </div>
                        <div className="text-[10px] text-[#A6B49D]">{sh.confirmed_count} confirmed</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. PINNED SCROLL STORYTELLING: PROBLEM & SOLUTION */}
      <section id="overview" className="pinned-story-section py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#102719]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-start">
          <div className="pinned-story-left lg:col-span-5">
            <SectionHeader
              eyebrow="02 • Problem & Solution"
              title="Built to eliminate double-booking and stale headcounts"
              subtitle="Scroll through how VolunteerConnect replaces fragile spreadsheets with deterministic database guarantees."
            />
          </div>
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-red-500/30 bg-[#09180F] p-6">
              <div className="flex items-center gap-2 text-sm font-bold text-red-300">
                <AlertCircle className="h-4 w-4" /> 01 • Manual Coordination Failure
              </div>
              <p className="mt-2 text-sm text-[#C1CBB9]">
                Volunteers accidentally book overlapping shifts across zones while simultaneous last-seat signups silently exceed capacity.
              </p>
            </div>
            <div className="rounded-2xl border border-[rgba(201,244,90,0.3)] bg-[#183522] p-6">
              <div className="flex items-center gap-2 text-sm font-bold text-[#C9F45A]">
                <Lock className="h-4 w-4" /> 02 • Canonical Row Locking & Idempotency
              </div>
              <p className="mt-2 text-sm text-[#F2F0D9]">
                Every signup acquires canonical row locks (`Volunteer` → `Shift`) inside an atomic transaction, rejecting overlaps (`409 OVERLAPPING_SHIFT`) and full slots (`409 SHIFT_FULL`).
              </p>
            </div>
            <div className="rounded-2xl border border-[rgba(201,244,90,0.3)] bg-[#09180F] p-6">
              <div className="flex items-center gap-2 text-sm font-bold text-[#C9F45A]">
                <CheckCircle2 className="h-4 w-4" /> 03 • Live Channels Sync & Immutable Audit
              </div>
              <p className="mt-2 text-sm text-[#C1CBB9]">
                Django Channels + Redis push vacancy updates in sub-second real time while AuditLog preserves every accepted and rejected action.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. LIVE SHIFT PLANNER */}
      <section id="live-planner" className="py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#09180F]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <SectionHeader
            eyebrow="03 • Interactive Scheduler"
            title="Live Shift Planner"
            subtitle="Switch between Week and Month views, filter by Event or Zone, and click any shift card to inspect live capacity and conflict status."
          />
          <LiveShiftPlanner mode="public-preview" />
        </div>
      </section>

      {/* 4. FOUR ROLE EXPERIENCES */}
      <section id="roles" className="py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#102719]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="04 • Role Ecosystem"
            title="Four specialized portals, one source of truth"
          />
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-2.5">
              {ROLE_ECOSYSTEM.map((role, idx) => (
                <button
                  key={role.key}
                  onClick={() => setActiveRoleIdx(idx)}
                  className={`w-full text-left rounded-xl border p-4 transition-all ${
                    activeRoleIdx === idx
                      ? "border-[#C9F45A] bg-[#183522]"
                      : "border-[rgba(201,244,90,0.16)] bg-[#09180F] hover:border-[rgba(201,244,90,0.35)]"
                  }`}
                >
                  <div className="font-display text-lg font-bold uppercase text-[#F2F0D9]">{role.title}</div>
                  <div className="text-xs text-[#A6B49D] mt-0.5">{role.tagline}</div>
                </button>
              ))}
            </div>
            <div className="lg:col-span-8 rounded-2xl border border-[rgba(201,244,90,0.22)] bg-[#09180F] p-6 sm:p-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeRole.key}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                >
                  <Badge tone="live">{activeRole.key}</Badge>
                  <h3 className="mt-3 font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">
                    {activeRole.title} Workspace
                  </h3>
                  <p className="mt-1 text-sm text-[#C1CBB9]">{activeRole.tagline}</p>
                  <ul className="mt-6 space-y-3 text-sm text-[#F2F0D9]">
                    {activeRole.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#C9F45A] mt-0.5 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6">
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-2 text-sm font-bold text-[#C9F45A] hover:underline"
                    >
                      Sign in to {activeRole.title} Portal <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* 5. EXPLORE EVENTS (WITH CLIP-PATH REVEAL & UNIQUE VECTOR ART) */}
      <section className="py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#09180F]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="05 • Event Discovery"
            title="Upcoming Community Events"
            action={
              <Link to="/events" className="text-sm font-bold text-[#C9F45A] hover:underline">
                View all events →
              </Link>
            }
          />
          {featured.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[rgba(201,244,90,0.22)] bg-[#102719] p-8 text-center text-sm text-[#A6B49D]">
              No published events yet. Sign in as an Organizer or run <code className="font-mono-code text-[#C9F45A]">seed_data</code>.
            </div>
          ) : (
            <div className="events-reveal-grid mt-8 grid gap-6 md:grid-cols-3">
              {featured.map((evt, idx) => (
                <HoverCard key={evt.id} className="event-clip-card">
                  <Link
                    to={`/events/${evt.id}`}
                    className="group block overflow-hidden rounded-2xl border border-[rgba(201,244,90,0.18)] bg-[#102719] hover:border-[#C9F45A] transition-colors"
                  >
                    <div className="relative h-32 bg-[#09180F] border-b border-[rgba(201,244,90,0.14)] overflow-hidden">
                      <EventEditorialArt index={idx} />
                      <div className="absolute inset-x-4 bottom-3 flex items-center justify-between">
                        <span className="font-mono-code text-xs font-bold text-[#C9F45A]">{evt.event_code}</span>
                        <Badge tone="live">{evt.status}</Badge>
                      </div>
                    </div>
                    <div className="p-6">
                      <h3 className="font-display text-xl font-bold uppercase text-[#F2F0D9] group-hover:text-[#C9F45A]">
                        {evt.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#C1CBB9] line-clamp-2">{evt.description}</p>
                      <div className="mt-4 space-y-1 text-xs text-[#A6B49D]">
                        <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-[#C9F45A]" /> {evt.location_name}</div>
                        <div className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-[#C9F45A]" /> {new Date(evt.start_at).toLocaleDateString()}</div>
                      </div>
                    </div>
                  </Link>
                </HoverCard>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. COMPLETE VOLUNTEER WORKFLOW */}
      <section className="py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#102719]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="06 • Volunteer Journey" title="Complete Volunteer Workflow" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: "01", title: "Discover Events", desc: "Filter upcoming events by location, date, and open shifts." },
              { step: "02", title: "Pre-Flight Check", desc: "Verify zero schedule overlap before submitting." },
              { step: "03", title: "Idempotent Signup", desc: "Atomic reservation with instant confirmation & notification." },
              { step: "04", title: "Live Check-In", desc: "Zone Lead scans QR or verifies attendance on-site." },
            ].map((w) => (
              <HoverCard key={w.step} className="rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#09180F] p-5">
                <div className="font-mono-code text-xs font-bold text-[#C9F45A]">STEP {w.step}</div>
                <h3 className="mt-2 font-display text-lg font-bold uppercase text-[#F2F0D9]">{w.title}</h3>
                <p className="mt-1.5 text-xs text-[#C1CBB9]">{w.desc}</p>
              </HoverCard>
            ))}
          </div>
        </div>
      </section>

      {/* 7. LIVE EVENT COMMAND CENTER + 8. QR ATTENDANCE */}
      <section className="py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#09180F]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-[rgba(201,244,90,0.2)] bg-[#102719] p-6">
            <div className="font-mono-code text-xs uppercase tracking-widest text-[#C9F45A]">07 • Command Center</div>
            <h3 className="mt-2 font-display text-2xl font-extrabold uppercase text-[#F2F0D9]">Live Event Command Center</h3>
            <p className="mt-2 text-sm text-[#C1CBB9]">
              Organizers monitor real-time shift fill rates, CP-5 over-capacity flags, and roster changes across every zone.
            </p>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-[#09180F] p-3 border border-[rgba(201,244,90,0.14)]">
                <div className="font-mono-code text-xl font-bold text-[#C9F45A]">
                  <AnimatedCounter value={allShifts.length} />
                </div>
                <div className="text-[11px] text-[#A6B49D]">Active Shifts</div>
              </div>
              <div className="rounded-xl bg-[#09180F] p-3 border border-[rgba(201,244,90,0.14)]">
                <div className="font-mono-code text-xl font-bold text-[#F2F0D9]">
                  <AnimatedCounter value={totalConf} />/{totalCap}
                </div>
                <div className="text-[11px] text-[#A6B49D]">Confirmed</div>
              </div>
              <div className="rounded-xl bg-[#09180F] p-3 border border-[rgba(201,244,90,0.14)]">
                <div className="font-mono-code text-xl font-bold text-[#C9F45A]">
                  <AnimatedCounter value={fillPct} suffix="%" />
                </div>
                <div className="text-[11px] text-[#A6B49D]">Fill Rate</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[rgba(201,244,90,0.2)] bg-[#102719] p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono-code text-xs uppercase tracking-widest text-[#C9F45A]">08 • Smart QR Attendance</span>
              <Badge tone="live">Backend Active</Badge>
            </div>
            <h3 className="mt-2 font-display text-2xl font-extrabold uppercase text-[#F2F0D9]">QR & Zone Check-In</h3>
            <p className="mt-2 text-sm text-[#C1CBB9]">
              Every confirmed signup receives a unique <code className="font-mono-code text-[#C9F45A]">qr_token</code> validated server-side against duplicate scans and late arrivals.
            </p>
            <div className="mt-5 flex items-center gap-4 rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#09180F] p-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#183522] text-[#C9F45A]">
                <QrCode className="h-8 w-8" />
              </div>
              <div className="text-xs">
                <div className="font-mono-code text-[#C9F45A]">POST /api/v1/attendance/qr-scan/</div>
                <div className="text-[#F2F0D9] font-semibold mt-0.5">Duplicate-Scan & Late-Arrival Guard</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. INTERACTIVE ZONE MAP + 10. RULE-BASED OPERATIONS COPILOT */}
      <section className="py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#102719]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] p-6">
            <div className="font-mono-code text-xs uppercase tracking-widest text-[#C9F45A]">09 • Interactive Zone Map</div>
            <h3 className="mt-2 font-display text-2xl font-extrabold uppercase text-[#F2F0D9]">Live Event Zones</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {zones.slice(0, 4).map((z, idx) => (
                <button
                  key={z.id}
                  onClick={() => setSelectedZoneIdx(idx)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selectedZoneIdx === idx ? "bg-[#C9F45A] text-[#09180F]" : "bg-[#183522] text-[#C1CBB9]"
                  }`}
                >
                  {z.zone_code} • {z.name}
                </button>
              ))}
            </div>
            {activeZone && (
              <div className="mt-4 rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-4 text-xs space-y-1">
                <div className="font-mono-code text-[#C9F45A]">{activeZone.event_title}</div>
                <div className="text-sm font-bold text-[#F2F0D9]">{activeZone.name}</div>
                <div className="text-[#C1CBB9]">Zone Lead: {activeZone.zone_lead_name ?? "Unassigned"}</div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono-code text-xs uppercase tracking-widest text-[#C9F45A]">10 • Operations Copilot</span>
              <Badge tone="neutral">{user && user.role !== "VOLUNTEER" ? "Rule-Based API" : "Rule-Based Preview"}</Badge>
            </div>
            <h3 className="mt-2 font-display text-2xl font-extrabold uppercase text-[#F2F0D9]">Rule-Based Operations Copilot</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {copilotPrompts.map((label, idx) => (
                <button
                  key={label}
                  onClick={() => {
                    setCopilotPromptIdx(idx);
                    if (user && user.role !== "VOLUNTEER") {
                      copilotMutation.mutate(label);
                    }
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    copilotPromptIdx === idx ? "bg-[#C9F45A] text-[#09180F]" : "bg-[#183522] text-[#C1CBB9]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-4 text-xs text-[#C1CBB9]">
              <Bot className="h-5 w-5 text-[#C9F45A] shrink-0 mt-0.5" />
              <span>
                {copilotMutation.data ? (
                  copilotMutation.data.summary
                ) : (
                  <>
                    {copilotPromptIdx === 0 && "Identifies published shifts with open vacancies so Organizers can target recruitment."}
                    {copilotPromptIdx === 1 && "Surfaces shifts flagged is_over_capacity=True after CP-5 capacity reductions."}
                    {copilotPromptIdx === 2 && "Summarizes EXPECTED / NO_SHOW attendance records for Zone Leads."}
                  </>
                )}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 11. ANALYTICS & IMPACT + 12. SECURITY & RELIABILITY */}
      <section className="py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#09180F]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div>
            <SectionHeader eyebrow="11 • Analytics & Impact" title="Real-Time Operational Telemetry" />
            <div className="mt-6 rounded-2xl border border-[rgba(201,244,90,0.18)] bg-[#102719] p-6">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="flex items-center gap-2 font-semibold text-[#F2F0D9]">
                  <BarChart3 className="h-4 w-4 text-[#C9F45A]" /> Overall Shift Fill Rate
                </span>
                <span className="font-mono-code font-bold text-[#C9F45A]">
                  <AnimatedCounter value={fillPct} suffix="%" />
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-[#09180F] overflow-hidden">
                <div className="h-full rounded-full bg-[#C9F45A] transition-all duration-700" style={{ width: `${fillPct}%` }} />
              </div>
            </div>
          </div>

          <div>
            <SectionHeader eyebrow="12 • Security & Reliability" title="Enterprise-Grade Guardrails" />
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { icon: <Lock className="h-5 w-5" />, title: "Idempotency Keys", desc: "SHA-256 request hashing prevents duplicate signups." },
                { icon: <ShieldCheck className="h-5 w-5" />, title: "Server-Side RBAC", desc: "403 enforcement on every REST & WebSocket endpoint." },
                { icon: <Activity className="h-5 w-5" />, title: "CP-5 Capacity Guard", desc: "Preserves confirmed signups when capacity drops." },
                { icon: <Layers className="h-5 w-5" />, title: "Immutable AuditLog", desc: "Append-only ledger of accepted & rejected mutations." },
              ].map((s) => (
                <div key={s.title} className="rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5">
                  <div className="text-[#C9F45A]">{s.icon}</div>
                  <h3 className="mt-3 font-display text-lg font-bold uppercase text-[#F2F0D9]">{s.title}</h3>
                  <p className="mt-1 text-xs text-[#C1CBB9]">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 13. FAQ */}
      <section id="faq" className="py-16 border-b border-[rgba(201,244,90,0.16)] bg-[#102719]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeader eyebrow="13 • FAQ" title="Frequently Asked Questions" />
          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => (
              <div key={item.q} className="rounded-xl border border-[rgba(201,244,90,0.18)] bg-[#09180F]">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#F2F0D9]"
                  aria-expanded={openFaq === idx}
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 text-[#C9F45A] transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
                </button>
                {openFaq === idx && (
                  <div className="border-t border-[rgba(201,244,90,0.12)] px-5 py-3.5 text-sm text-[#C1CBB9]">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 14. FINAL CTA */}
      <section className="py-20 bg-[#09180F]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="font-mono-code text-xs uppercase tracking-widest text-[#C9F45A]">14 • Get Started</div>
          <h2 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold uppercase text-[#F2F0D9]">
            Ready to make every <span className="text-[#C9F45A]">shift count?</span>
          </h2>
          <p className="mt-3 text-sm text-[#C1CBB9] max-w-xl mx-auto">
            Explore live events or sign in with your Volunteer, Organizer, Zone Lead, or Administrator account.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3.5">
            <Link to="/register" className="rounded-full bg-[#C9F45A] px-7 py-3.5 text-sm font-bold text-[#09180F] hover:bg-[#B6DC51]">
              Create Account
            </Link>
            <Link to="/login" className="rounded-full border border-[rgba(201,244,90,0.35)] px-7 py-3.5 text-sm font-semibold text-[#F2F0D9] hover:bg-[#183522]">
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
