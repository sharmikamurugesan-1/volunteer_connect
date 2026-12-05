import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  LayoutDashboard,
  MapPin,
  UserCheck,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { LiveShiftPlanner } from "@/components/LiveShiftPlanner";
import { Badge, Button } from "@/components/ui/Primitives";
import type { EventItem, PaginatedResponse, ShiftItem } from "@/types/domain";

const WORKSPACE_PAGES = [
  {
    title: "Dashboard",
    desc: "Featured event, 4 key stats, upcoming shifts, and recent activity at a glance.",
    icon: <LayoutDashboard className="h-4 w-4 text-[#BEF264]" />,
  },
  {
    title: "Events",
    desc: "Browse upcoming community events with location, date, and available places.",
    icon: <Calendar className="h-4 w-4 text-[#BEF264]" />,
  },
  {
    title: "Shifts",
    desc: "Weekly calendar with clear Available, Booked, and Full shift indicators.",
    icon: <Clock className="h-4 w-4 text-[#BEF264]" />,
  },
  {
    title: "People & Teams",
    desc: "Volunteer and team profiles grouped clearly by event zone and role.",
    icon: <Users className="h-4 w-4 text-[#BEF264]" />,
  },
  {
    title: "Zones & Attendance",
    desc: "Visual event zone map, team assignments, and simple check-in tracking.",
    icon: <MapPin className="h-4 w-4 text-[#BEF264]" />,
  },
  {
    title: "Notifications",
    desc: "Grouped unread updates, shift confirmations, and event announcements.",
    icon: <Bell className="h-4 w-4 text-[#BEF264]" />,
  },
  {
    title: "My Profile",
    desc: "Personal details, verified volunteer hours, and contribution history.",
    icon: <UserCheck className="h-4 w-4 text-[#BEF264]" />,
  },
];

const FAQS = [
  {
    q: "How do I book a volunteer shift?",
    a: "Sign in or register, open the Shifts page, pick a day on the weekly calendar, and click Book a Shift. Your booking is confirmed immediately if places are available.",
  },
  {
    q: "What if two shifts overlap in time?",
    a: "VolunteerConnect automatically checks your schedule and warns you before you book an overlapping shift so you never double-book yourself.",
  },
  {
    q: "What happens when a shift is full?",
    a: "You can join the shift waitlist in one click and receive a notification if a place opens up.",
  },
  {
    q: "How does on-site attendance work?",
    a: "Volunteers show their Check-In Pass from Zones & Attendance, and Zone Leads or Organizers mark check-in and completion on site.",
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const { data: eventsData } = useQuery({
    queryKey: ["public-landing-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });

  const { data: shiftsData } = useQuery({
    queryKey: ["public-landing-shifts"],
    queryFn: async () => (await api.get<PaginatedResponse<ShiftItem>>("/shifts/")).data,
  });

  const events = eventsData?.results ?? [];
  const shifts = shiftsData?.results ?? [];
  const totalOpenPlaces = shifts.reduce((acc, s) => acc + Math.max(0, s.vacancies), 0);

  return (
    <div className="bg-[#070E0A] text-[#F4F7F2]">
      {/* 1. Clean Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-20 lg:pb-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[rgba(244,247,242,0.1)] bg-[#0E1A13] px-3.5 py-1.5 text-xs font-medium text-[#BEF264]">
              <span className="h-2 w-2 rounded-full bg-[#34D399]" />
              Live Community Coordination
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F4F7F2] leading-[1.08]">
              Make every volunteer shift <span className="text-[#BEF264]">simple and organized.</span>
            </h1>

            <p className="max-w-xl text-base text-[#9BA99E] leading-relaxed">
              Discover local events, book shifts without schedule conflicts, coordinate event zones, and track verified volunteer contributions in one clean workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={user ? "/app" : "/events"}>
                <Button size="lg">
                  {user ? "Open Dashboard" : "Explore Events"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#live-planner">
                <Button variant="outline" size="lg">
                  View Schedule
                </Button>
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 max-w-md border-t border-[rgba(244,247,242,0.08)]">
              <div>
                <div className="font-mono-code text-xl font-bold text-[#F4F7F2]">{events.length}</div>
                <div className="text-xs text-[#9BA99E]">Active Events</div>
              </div>
              <div>
                <div className="font-mono-code text-xl font-bold text-[#BEF264]">{shifts.length}</div>
                <div className="text-xs text-[#9BA99E]">Open Shifts</div>
              </div>
              <div>
                <div className="font-mono-code text-xl font-bold text-[#34D399]">{totalOpenPlaces}</div>
                <div className="text-xs text-[#9BA99E]">Available Places</div>
              </div>
            </div>
          </div>

          {/* Right Live Schedule Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[rgba(244,247,242,0.1)] bg-[#0E1A13] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-[#BEF264]">Upcoming Shifts</div>
                  <div className="text-sm font-bold text-[#F4F7F2]">Live Availability</div>
                </div>
                <Badge tone="live">Open Now</Badge>
              </div>

              <div className="space-y-2.5">
                {shifts.slice(0, 4).map((sh) => (
                  <a
                    key={sh.id}
                    href="#live-planner"
                    className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] p-3.5 hover:border-[rgba(190,242,100,0.35)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F4F7F2] truncate">{sh.title}</div>
                      <div className="text-xs text-[#9BA99E] truncate">
                        {sh.zone_name} • {new Date(sh.start_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                    <Badge tone={sh.vacancies > 0 ? "info" : "warning"}>
                      {sh.vacancies > 0 ? `${sh.vacancies} places` : "Full"}
                    </Badge>
                  </a>
                ))}
                {shifts.length === 0 && (
                  <div className="rounded-xl bg-[#070E0A] p-4 text-xs text-[#9BA99E] text-center">
                    No shifts published right now.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Unified 7-Page Workspace Overview */}
      <section id="features" className="border-t border-[rgba(244,247,242,0.08)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#BEF264]">Everything in One Place</div>
            <h2 className="mt-1.5 text-3xl font-bold tracking-tight text-[#F4F7F2]">
              Seven focused pages for volunteers and organizers
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKSPACE_PAGES.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-2.5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14261c] border border-[rgba(244,247,242,0.08)]">
                  {item.icon}
                </div>
                <h3 className="text-sm font-bold text-[#F4F7F2]">{item.title}</h3>
                <p className="text-xs text-[#9BA99E] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Interactive Shift Schedule Preview */}
      <section id="live-planner" className="border-t border-[rgba(244,247,242,0.08)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#BEF264]">Weekly Schedule</div>
              <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#F4F7F2]">
                Explore available shifts
              </h2>
            </div>
            <Link to={user ? "/app/shifts" : "/register"}>
              <Button size="sm">
                {user ? "Open Shifts Page" : "Sign Up to Book"}
              </Button>
            </Link>
          </div>
          <LiveShiftPlanner mode="public-preview" />
        </div>
      </section>

      {/* 4. How It Works */}
      <section id="how-it-works" className="border-t border-[rgba(244,247,242,0.08)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#BEF264]">Simple Workflow</div>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#F4F7F2]">How VolunteerConnect works</h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Discover Events",
                text: "Browse upcoming community drives by location, date, and open volunteer places.",
              },
              {
                step: "02",
                title: "Book Conflict-Free Shifts",
                text: "Pick shifts on the weekly calendar with automatic overlap and capacity protection.",
              },
              {
                step: "03",
                title: "Check In & Track Impact",
                text: "Use your Check-In Pass on site and view verified volunteer hours in My Profile.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-6 space-y-2"
              >
                <div className="font-mono-code text-xs font-bold text-[#BEF264]">{item.step}</div>
                <h3 className="text-base font-bold text-[#F4F7F2]">{item.title}</h3>
                <p className="text-xs text-[#9BA99E] leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FAQ */}
      <section id="faq" className="border-t border-[rgba(244,247,242,0.08)] py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#BEF264]">Common Questions</div>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#F4F7F2]">Frequently asked questions</h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#F4F7F2]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`h-4 w-4 text-[#9BA99E] transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && <div className="px-5 pb-4 text-xs text-[#9BA99E] leading-relaxed">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Final CTA */}
      <section className="border-t border-[rgba(244,247,242,0.08)] py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="rounded-2xl border border-[rgba(190,242,100,0.2)] bg-[#0E1A13] p-8 sm:p-10 space-y-4">
            <CheckCircle2 className="h-8 w-8 text-[#BEF264] mx-auto" />
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F4F7F2]">Ready to join your next event?</h2>
            <p className="text-sm text-[#9BA99E] max-w-lg mx-auto">
              Create your volunteer account in seconds or sign in to view your upcoming shifts.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link to="/register">
                <Button size="lg">Join as Volunteer</Button>
              </Link>
              <Link to="/login">
                <Button variant="outline" size="lg">Sign In</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
