import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Calendar, CheckCircle2, Clock, MapPin, Plus, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button } from "@/components/ui/Primitives";
import { ActivityTimeline, LoadingSkeleton, MetricWidget } from "@/components/ui/DataWidgets";
import type {
  AnalyticsSummary,
  AnnouncementItem,
  AttendanceItem,
  EventItem,
  PaginatedResponse,
  ShiftItem,
  SignupItem,
} from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

interface EngagementData {
  verified_hours: number;
  completed_shifts: number;
}

export function DashboardPage() {
  const { user } = useAuth();
  const isCoordinator = user?.role === "ORGANIZER" || user?.role === "ADMINISTRATOR";
  const isStaff = user?.role !== "VOLUNTEER";

  const { data: eventsData, isLoading: eventsLoading } = useQuery({
    queryKey: ["app-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });

  const { data: shiftsData, isLoading: shiftsLoading } = useQuery({
    queryKey: ["app-shifts"],
    queryFn: async () => (await api.get<PaginatedResponse<ShiftItem>>("/shifts/")).data,
  });

  const { data: signupsData } = useQuery({
    queryKey: ["app-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });

  const { data: attendanceData } = useQuery({
    queryKey: ["app-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });

  const { data: announcementsData } = useQuery({
    queryKey: ["app-announcements"],
    queryFn: async () => (await api.get<PaginatedResponse<AnnouncementItem>>("/announcements/")).data,
  });

  const { data: engagement } = useQuery({
    queryKey: ["volunteer-engagement"],
    queryFn: async () => (await api.get<EngagementData>("/volunteers/me/engagement/")).data,
    enabled: user?.role === "VOLUNTEER",
  });

  const { data: summary } = useQuery({
    queryKey: ["app-analytics-summary"],
    queryFn: async () => (await api.get<AnalyticsSummary>("/analytics/summary/")).data,
    enabled: isStaff,
  });

  const events = eventsData?.results ?? [];
  const shifts = shiftsData?.results ?? [];
  const signups = signupsData?.results ?? [];
  const confirmedSignups = useMemo(() => signups.filter((s) => s.status === "CONFIRMED"), [signups]);
  const attendance = attendanceData?.results ?? [];
  const announcements = (announcementsData?.results ?? []).slice(0, 4);

  const featuredEvent = events.find((e) => e.status === "PUBLISHED") ?? events[0];
  const openPlaces = useMemo(
    () => shifts.reduce((acc, s) => acc + Math.max(0, s.vacancies), 0),
    [shifts]
  );
  const attendedCount = attendance.filter((a) => a.status === "CHECKED_IN" || a.status === "COMPLETED").length;
  const attendanceRate = attendance.length > 0 ? Math.round((attendedCount / attendance.length) * 100) : 100;

  if (eventsLoading || shiftsLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Welcome Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F7F2]">
            Welcome back, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-[#9BA99E]">
            Here is what is happening across your upcoming events and shifts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/app/events">
            <Button variant="outline" size="sm">
              Explore Events
            </Button>
          </Link>
          {isCoordinator ? (
            <Link to="/app/events">
              <Button size="sm">
                <Plus className="h-4 w-4" /> Create Event
              </Button>
            </Link>
          ) : (
            <Link to="/app/shifts">
              <Button size="sm">
                Book a Shift <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Featured Event */}
      {featuredEvent && (
        <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] overflow-hidden grid lg:grid-cols-12">
          <div className="lg:col-span-5 relative min-h-[180px] bg-[#14261c] flex items-end p-6 overflow-hidden">
            <svg
              viewBox="0 0 400 220"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <rect width="400" height="220" fill="#0E1A13" />
              <path d="M0 165 Q95 110 190 148 T400 120 L400 220 L0 220 Z" fill="#14261c" />
              <path d="M0 190 Q120 145 250 175 T400 155 L400 220 L0 220 Z" fill="#1a3124" />
              <circle cx="310" cy="64" r="34" fill="#BEF264" fillOpacity="0.14" />
              <circle cx="310" cy="64" r="14" fill="#BEF264" fillOpacity="0.28" />
            </svg>
            <div className="relative z-10">
              <Badge tone="info">Featured Event</Badge>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#9BA99E]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#BEF264]" />
                  {new Date(featuredEvent.start_at).toLocaleDateString(undefined, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#BEF264]" />
                  {featuredEvent.location_name}
                </span>
              </div>
              <h2 className="mt-2 text-xl sm:text-2xl font-bold text-[#F4F7F2]">{featuredEvent.title}</h2>
              <p className="mt-1.5 text-sm text-[#9BA99E] line-clamp-2">
                {featuredEvent.description || "Join community volunteers on site and coordinate across event zones."}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[rgba(244,247,242,0.08)]">
              <span className="text-xs font-medium text-[#34D399]">
                {openPlaces} available places across {featuredEvent.zone_count} zones
              </span>
              <div className="flex items-center gap-2">
                <Link to="/app/shifts">
                  <Button size="sm">View Schedule</Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Maximum 4 Important Statistic Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricWidget
          label={isStaff ? "Active Events" : "My Upcoming Shifts"}
          value={isStaff ? summary?.total_events ?? events.length : confirmedSignups.length}
          icon={<Calendar className="h-4 w-4" />}
          sublabel={isStaff ? "Published & planned" : "Confirmed on your schedule"}
        />
        <MetricWidget
          label="Available Places"
          value={openPlaces}
          icon={<Clock className="h-4 w-4" />}
          sublabel="Open shift slots right now"
        />
        <MetricWidget
          label={isStaff ? "Confirmed Volunteers" : "My Contributions"}
          value={isStaff ? summary?.total_confirmed ?? confirmedSignups.length : engagement?.verified_hours ?? 0}
          decimals={isStaff ? 0 : 1}
          suffix={isStaff ? "" : "h"}
          accent="ivory"
          icon={<Users className="h-4 w-4" />}
          sublabel={isStaff ? "Booked across all shifts" : `${engagement?.completed_shifts ?? 0} completed shifts`}
        />
        <MetricWidget
          label="Attendance Rate"
          value={attendanceRate}
          suffix="%"
          icon={<CheckCircle2 className="h-4 w-4" />}
          sublabel={attendance.length > 0 ? `${attendedCount} of ${attendance.length} checked in` : "Ready for check-in"}
        />
      </div>

      {/* Upcoming Events + My Upcoming Shifts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F4F7F2]">Upcoming Events</h2>
            <Link to="/app/events" className="text-xs font-semibold text-[#BEF264] hover:underline">
              See all
            </Link>
          </div>
          {events.length === 0 ? (
            <EmptyState title="No upcoming events" description="New community events will appear here soon." />
          ) : (
            <div className="space-y-3">
              {events.slice(0, 3).map((ev) => (
                <Link
                  key={ev.id}
                  to="/app/events"
                  className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] p-3.5 hover:border-[rgba(190,242,100,0.3)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#F4F7F2] truncate">{ev.title}</div>
                    <div className="mt-0.5 text-xs text-[#9BA99E] truncate">
                      {ev.location_name} • {new Date(ev.start_at).toLocaleDateString()}
                    </div>
                  </div>
                  <Badge tone={ev.status === "PUBLISHED" ? "live" : "neutral"}>
                    {ev.status === "PUBLISHED" ? "Open" : "Draft"}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F4F7F2]">
              {isStaff ? "Upcoming Shifts" : "My Upcoming Shifts"}
            </h2>
            <Link to="/app/shifts" className="text-xs font-semibold text-[#BEF264] hover:underline">
              View Schedule
            </Link>
          </div>

          {(isStaff ? shifts : confirmedSignups).length === 0 ? (
            <EmptyState
              title="No upcoming shifts booked"
              description="Visit Shifts or Explore Events to book your next shift."
            />
          ) : isStaff ? (
            <div className="space-y-2.5">
              {shifts.slice(0, 4).map((sh) => (
                <div
                  key={sh.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] p-3.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F4F7F2] truncate">{sh.title}</div>
                    <div className="text-xs text-[#9BA99E] truncate">
                      {sh.zone_name} • {new Date(sh.start_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                  <Badge tone={sh.vacancies > 0 ? "info" : "warning"}>
                    {sh.vacancies > 0 ? `${sh.vacancies} open` : "Full"}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {confirmedSignups.slice(0, 4).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] p-3.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F4F7F2] truncate">{s.shift_title}</div>
                    <div className="text-xs text-[#9BA99E] truncate">
                      {s.event_title} • {s.zone_name}
                    </div>
                  </div>
                  <Badge tone="live">Booked</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Contribution Summary + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-4">
          <h2 className="text-base font-bold text-[#F4F7F2]">Contribution Summary</h2>
          <div className="rounded-xl bg-[#070E0A] p-4 border border-[rgba(244,247,242,0.06)] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9BA99E]">Overall Shift Fill</span>
              <span className="font-mono-code font-semibold text-[#BEF264]">
                {shifts.reduce((a, s) => a + s.confirmed_count, 0)} / {shifts.reduce((a, s) => a + s.capacity, 0)} booked
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#14261c] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#BEF264]"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      (shifts.reduce((a, s) => a + s.confirmed_count, 0) /
                        Math.max(1, shifts.reduce((a, s) => a + s.capacity, 0))) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
            <p className="text-xs text-[#9BA99E]">
              {user?.role === "VOLUNTEER"
                ? `You have completed ${engagement?.completed_shifts ?? 0} shifts (${engagement?.verified_hours ?? 0} hours).`
                : `${shifts.length} active shifts across ${events.length} events.`}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F4F7F2]">Recent Activity</h2>
            <Link to="/app/notifications" className="text-xs font-semibold text-[#BEF264] hover:underline">
              All updates
            </Link>
          </div>
          {announcements.length === 0 ? (
            <EmptyState title="All quiet" description="Recent updates and announcements will appear here." />
          ) : (
            <ActivityTimeline
              items={announcements.map((a) => ({
                id: a.id,
                title: a.title,
                subtitle: `${a.event_title} — ${a.body}`,
                timestamp: new Date(a.created_at).toLocaleDateString(),
                tone: a.priority === "URGENT" ? "warning" : "live",
              }))}
            />
          )}
        </div>
      </div>
    </div>
  );
}
