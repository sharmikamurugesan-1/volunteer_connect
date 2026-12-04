import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Calendar,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { LiveShiftPlanner } from "@/components/LiveShiftPlanner";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { ChartPanel, InteractiveBarChart, InteractiveDonutChart } from "@/components/ui/Charts";
import {
  ActivityTimeline,
  CapacityIndicator,
  LoadingSkeleton,
  MetricWidget,
  SearchFilterBar,
  StatusBadge,
} from "@/components/ui/DataWidgets";
import type {
  AnalyticsSummary,
  AnnouncementItem,
  AttendanceItem,
  EventItem,
  PaginatedResponse,
  ShiftItem,
  SignupItem,
  ZoneItem,
} from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

interface CommandCenterData {
  attendance_counts: { expected: number; checked_in: number; completed: number; no_show: number };
  active_volunteers: number;
  shift_occupancy: {
    shift_code: string;
    title: string;
    zone_name: string;
    confirmed_count: number;
    capacity: number;
    is_over_capacity: boolean;
  }[];
  critical_alerts: { severity: string; code: string; message: string }[];
  last_activity: { action: string; target_model: string; result: string; created_at: string }[];
  recent_announcements?: { code: string; title: string; priority: string }[];
}

interface ZoneMapRow {
  id: string;
  zone_code: string;
  name: string;
  event_title: string;
  confirmed_count: number;
  capacity: number;
  checked_in_count: number;
  staffing_pct: number;
}

export function OrganizerDashboard() {
  const navigate = useNavigate();
  const [selectedEventId, setSelectedEventId] = useState("");

  const { data: eventsData } = useQuery({
    queryKey: ["organizer-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["organizer-analytics", selectedEventId],
    queryFn: async () =>
      (
        await api.get<AnalyticsSummary>("/analytics/summary/", {
          params: selectedEventId ? { event_id: selectedEventId } : {},
        })
      ).data,
  });

  const { data: cc } = useQuery({
    queryKey: ["organizer-command-center", selectedEventId],
    queryFn: async () =>
      (
        await api.get<CommandCenterData>("/analytics/command-center/", {
          params: selectedEventId ? { event_id: selectedEventId } : {},
        })
      ).data,
  });

  const events = eventsData?.results ?? [];
  const attCounts = cc?.attendance_counts ?? { expected: 0, checked_in: 0, completed: 0, no_show: 0 };
  const totalAtt = attCounts.expected + attCounts.checked_in + attCounts.completed + attCounts.no_show;
  const attendanceRate =
    totalAtt > 0 ? Math.round(((attCounts.checked_in + attCounts.completed) / totalAtt) * 100) : 0;

  const openShiftCount = useMemo(
    () => (cc?.shift_occupancy ?? []).filter((s) => s.confirmed_count < s.capacity && !s.is_over_capacity).length,
    [cc]
  );

  const occupancyBars = useMemo(
    () =>
      (cc?.shift_occupancy ?? []).map((sh) => ({
        label: `${sh.shift_code} • ${sh.title}`,
        value: sh.confirmed_count,
        max: Math.max(1, sh.capacity),
        tone: (sh.is_over_capacity ? "amber" : "lime") as "amber" | "lime",
        meta: sh.is_over_capacity ? "CP-5" : sh.zone_name,
      })),
    [cc]
  );

  const attendanceSegments = [
    { label: "Checked In", value: attCounts.checked_in, color: "#C9F45A" },
    { label: "Completed", value: attCounts.completed, color: "#B6DC51" },
    { label: "Expected", value: attCounts.expected, color: "#A6B49D" },
    { label: "No Show", value: attCounts.no_show, color: "#EF4444" },
  ];

  if (isLoading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="font-mono-code text-[11px] uppercase tracking-widest text-[#C9F45A]">
            ORGANIZER COMMAND CENTER
          </div>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#F2F0D9]">
            Operations Overview
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter dashboard by event"
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#102719] px-3 py-2 text-xs text-[#F2F0D9]"
          >
            <option value="">All Managed Events</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.event_code} — {ev.title}
              </option>
            ))}
          </select>
          <Button size="sm" onClick={() => navigate("/app/organizer/events")}>
            <Plus className="h-3.5 w-3.5" /> Create Event
          </Button>
        </div>
      </div>

      {/* Row 1: 4 Compact KPI Widgets */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricWidget
          label="Active Events"
          value={data?.total_events ?? 0}
          icon={<Calendar className="h-4 w-4" />}
          sublabel={`${data?.total_shifts ?? 0} total shifts`}
        />
        <MetricWidget
          label="Registered Volunteers"
          value={cc?.active_volunteers ?? data?.active_signups ?? 0}
          icon={<Users className="h-4 w-4" />}
          sublabel={`${data?.total_confirmed ?? 0} / ${data?.total_capacity ?? 0} slots filled`}
        />
        <MetricWidget
          label="Open Shifts"
          value={openShiftCount}
          accent="ivory"
          icon={<ClipboardList className="h-4 w-4" />}
          sublabel={`${data?.fill_rate_pct ?? 0}% overall fill rate`}
        />
        <MetricWidget
          label="Attendance Rate"
          value={attendanceRate}
          suffix="%"
          icon={<CheckCircle2 className="h-4 w-4" />}
          sublabel={`${attCounts.checked_in + attCounts.completed} of ${totalAtt} present`}
        />
      </div>

      {/* Row 2: Attendance Donut + Shift Occupancy Bar Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartPanel
          title="Attendance Status Distribution"
          subtitle="Live check-in and completion breakdown"
          className="lg:col-span-5"
          isEmpty={totalAtt === 0}
          emptyTitle="No attendance records"
          emptyDescription="Attendance metrics appear once volunteers confirm shifts."
        >
          <InteractiveDonutChart
            segments={attendanceSegments}
            centerLabel="Attendance"
            centerValue={totalAtt}
          />
        </ChartPanel>

        <ChartPanel
          title="Shift Occupancy Breakdown"
          subtitle="Confirmed headcount vs shift capacity (CP-5 highlighted)"
          className="lg:col-span-7"
          isEmpty={occupancyBars.length === 0}
          emptyTitle="No shifts yet"
          emptyDescription="Create shifts to monitor live occupancy."
        >
          <InteractiveBarChart data={occupancyBars} />
        </ChartPanel>
      </div>

      {/* Row 3: Upcoming Events with Operations Links + Staffing Alerts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F2F0D9]">Managed Events & Operations</h2>
            <Link to="/app/organizer/events" className="text-xs font-semibold text-[#C9F45A] hover:underline">
              View All
            </Link>
          </div>
          {events.length === 0 ? (
            <EmptyState title="No events" description="Create your first event to launch operations." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {events.slice(0, 4).map((ev) => (
                <Link
                  key={ev.id}
                  to={`/app/organizer/events/${ev.id}`}
                  className="group rounded-xl border border-[rgba(201,244,90,0.14)] bg-[#09180F] p-4 hover:border-[#C9F45A] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-code text-[11px] text-[#C9F45A]">{ev.event_code}</span>
                    <StatusBadge status={ev.status} />
                  </div>
                  <div className="mt-2 font-semibold text-sm text-[#F2F0D9] group-hover:text-[#C9F45A] truncate">
                    {ev.title}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#A6B49D]">
                    <span className="truncate">{ev.location_name}</span>
                    <span className="inline-flex items-center gap-0.5 text-[#C9F45A] shrink-0">
                      Ops <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
            <h2 className="text-sm font-semibold text-[#F2F0D9]">Staffing & Capacity Alerts</h2>
          </div>
          {(cc?.critical_alerts ?? []).length === 0 ? (
            <EmptyState title="All shifts healthy" description="No understaffed or CP-5 over-capacity alerts." />
          ) : (
            <div className="space-y-2">
              {(cc?.critical_alerts ?? []).slice(0, 5).map((al, i) => (
                <div
                  key={`${al.code}-${i}`}
                  className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200"
                >
                  <span className="font-mono-code font-bold mr-1.5">{al.code}:</span>
                  {al.message}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Activity Timeline + Recent Announcements */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#F2F0D9]">Recent Operational Activity</h2>
          <ActivityTimeline
            items={(cc?.last_activity ?? []).map((act, idx) => ({
              id: `${act.action}-${idx}`,
              title: `${act.action} → ${act.target_model}`,
              subtitle: `Outcome: ${act.result}`,
              timestamp: new Date(act.created_at).toLocaleTimeString(),
              tone: act.result === "SUCCESS" ? "live" : "warning",
            }))}
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F2F0D9]">Recent Announcements</h2>
            <Link to="/app/organizer/announcements" className="text-xs text-[#C9F45A] hover:underline">
              Broadcast
            </Link>
          </div>
          {(cc?.recent_announcements ?? []).length === 0 ? (
            <div className="text-xs text-[#A6B49D]">No announcements broadcast yet.</div>
          ) : (
            <div className="space-y-2">
              {(cc?.recent_announcements ?? []).map((ann) => (
                <div
                  key={ann.code}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(201,244,90,0.14)] bg-[#09180F] px-3 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-mono-code text-[#C9F45A] mr-2">{ann.code}</span>
                    <span className="text-[#F2F0D9] font-medium">{ann.title}</span>
                  </div>
                  <StatusBadge status={ann.priority} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function OrganizerEventOperationsPage() {
  const { id } = useParams<{ id: string }>();

  const { data: event, isLoading } = useQuery({
    queryKey: ["organizer-event-detail", id],
    queryFn: async () => (await api.get<EventItem>(`/events/${id}/`)).data,
    enabled: !!id,
  });

  const { data: cc } = useQuery({
    queryKey: ["organizer-event-cc", id],
    queryFn: async () => (await api.get<CommandCenterData>("/analytics/command-center/", { params: { event_id: id } })).data,
    enabled: !!id,
  });

  const { data: zonesMap } = useQuery({
    queryKey: ["organizer-event-zones-map"],
    queryFn: async () => (await api.get<{ zones: ZoneMapRow[] }>("/zones/map/")).data,
  });

  const { data: signupsData } = useQuery({
    queryKey: ["organizer-event-signups", id],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
    enabled: !!id,
  });

  const { data: annData } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => (await api.get<PaginatedResponse<AnnouncementItem>>("/announcements/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  if (!event) return <EmptyState title="Event not found" description="Verify the event ID and your permissions." />;

  const eventSignups = (signupsData?.results ?? []).filter((s) => s.event_id === event.id);
  const eventZones = (zonesMap?.zones ?? []).filter((z) => z.event_title === event.title);
  const eventAnnouncements = (annData?.results ?? []).filter((a) => a.event === event.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/app/organizer/events" className="text-xs font-semibold text-[#C9F45A] hover:underline">
            ← Back to Event Management
          </Link>
          <div className="mt-2 flex items-center gap-3">
            <span className="font-mono-code text-xs text-[#C9F45A]">{event.event_code}</span>
            <StatusBadge status={event.status} />
          </div>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#F2F0D9]">
            {event.title} — Operations
          </h1>
          <p className="mt-1 text-xs text-[#C1CBB9]">
            {event.location_name} • {new Date(event.start_at).toLocaleString()} — {new Date(event.end_at).toLocaleString()}
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-4">
        <MetricWidget label="Zones" value={event.zone_count} icon={<MapPin className="h-4 w-4" />} />
        <MetricWidget label="Shifts" value={event.shift_count} icon={<ClipboardList className="h-4 w-4" />} />
        <MetricWidget label="Confirmed Roster" value={eventSignups.filter((s) => s.status === "CONFIRMED").length} icon={<Users className="h-4 w-4" />} />
        <MetricWidget label="Checked In" value={(cc?.attendance_counts.checked_in ?? 0) + (cc?.attendance_counts.completed ?? 0)} icon={<CheckCircle2 className="h-4 w-4" />} />
      </div>

      {/* Shift Timeline + Zone Staffing */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <LiveShiftPlanner mode="app" fixedEventId={event.id} />
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#F2F0D9]">Zone Staffing</h2>
            {eventZones.length === 0 ? (
              <div className="text-xs text-[#A6B49D]">No zones mapped for this event yet.</div>
            ) : (
              <div className="space-y-3">
                {eventZones.map((zm) => (
                  <div key={zm.id} className="rounded-xl bg-[#09180F] p-3 border border-[rgba(201,244,90,0.12)]">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-mono-code text-[#C9F45A]">{zm.zone_code} • {zm.name}</span>
                      <span className="text-[#F2F0D9] font-mono-code">{zm.checked_in_count} checked in</span>
                    </div>
                    <CapacityIndicator confirmed={zm.confirmed_count} capacity={Math.max(1, zm.capacity)} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#F2F0D9]">Event Announcements ({eventAnnouncements.length})</h2>
            {eventAnnouncements.length === 0 ? (
              <div className="text-xs text-[#A6B49D]">No announcements for this event.</div>
            ) : (
              <div className="space-y-2">
                {eventAnnouncements.slice(0, 4).map((a) => (
                  <div key={a.id} className="rounded-xl bg-[#09180F] p-3 text-xs border border-[rgba(201,244,90,0.12)]">
                    <div className="flex justify-between">
                      <span className="font-semibold text-[#F2F0D9]">{a.title}</span>
                      <StatusBadge status={a.priority} />
                    </div>
                    <p className="mt-1 text-[#C1CBB9]">{a.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Volunteer Roster */}
      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#F2F0D9]">Event Volunteer Roster ({eventSignups.length})</h2>
        {eventSignups.length === 0 ? (
          <EmptyState title="No signups yet" description="Volunteers who register for shifts will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[rgba(201,244,90,0.14)] uppercase text-[#A6B49D]">
                <tr>
                  <th className="py-2.5 pr-4">Volunteer</th>
                  <th className="py-2.5 pr-4">Shift</th>
                  <th className="py-2.5 pr-4">Zone</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
                {eventSignups.slice(0, 15).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#F2F0D9]">{s.volunteer_name} ({s.volunteer_code})</td>
                    <td className="py-2.5 pr-4 text-[#C1CBB9]">{s.shift_code} — {s.shift_title}</td>
                    <td className="py-2.5 pr-4 text-[#A6B49D]">{s.zone_name}</td>
                    <td className="py-2.5"><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function OrganizerEventsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [title, setTitle] = useState("");
  const [locationName, setLocationName] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editLocation, setEditLocation] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["organizer-events", search],
    queryFn: async () =>
      (await api.get<PaginatedResponse<EventItem>>("/events/", { params: { search: search || undefined } })).data,
  });

  const createEvent = useMutation({
    mutationFn: async () =>
      (
        await api.post("/events/", {
          title,
          location_name: locationName,
          start_at: new Date(startAt).toISOString(),
          end_at: new Date(endAt).toISOString(),
          status: "PUBLISHED",
        })
      ).data,
    onSuccess: () => {
      toast.success("Event created.");
      setTitle("");
      setLocationName("");
      queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const updateEvent = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<EventItem> }) =>
      (await api.patch(`/events/${id}/`, payload)).data,
    onSuccess: () => {
      toast.success("Event updated.");
      setEditingEvent(null);
      queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const events = useMemo(() => {
    return (data?.results ?? []).filter((ev) => statusFilter === "ALL" || ev.status === statusFilter);
  }, [data, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Event Management</h1>
        <div className="inline-flex rounded-full border border-[rgba(201,244,90,0.2)] bg-[#102719] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`rounded-full px-3.5 py-1 font-semibold ${viewMode === "list" ? "bg-[#C9F45A] text-[#09180F]" : "text-[#C1CBB9]"}`}
          >
            List
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`rounded-full px-3.5 py-1 font-semibold ${viewMode === "grid" ? "bg-[#C9F45A] text-[#09180F]" : "text-[#C1CBB9]"}`}
          >
            Grid
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5">
        <h2 className="text-sm font-semibold text-[#F2F0D9] mb-3">Create New Event</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <input value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="Location" className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <input type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <Button
            onClick={() => createEvent.mutate()}
            disabled={!title || !locationName || !startAt || !endAt || createEvent.isPending}
          >
            Create Event
          </Button>
        </div>
      </div>

      <SearchFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search managed events...">
        <select
          aria-label="Filter events by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </SearchFilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : events.length === 0 ? (
        <EmptyState title="No events" description="Create your first event above or adjust filters." />
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {events.map((evt) => (
            <div key={evt.id} className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-code text-xs text-[#C9F45A]">{evt.event_code}</span>
                  <StatusBadge status={evt.status} />
                </div>
                <h3 className="mt-2 font-display text-xl font-bold uppercase text-[#F2F0D9]">{evt.title}</h3>
                <div className="mt-1 text-xs text-[#A6B49D]">{evt.location_name}</div>
                <div className="mt-2 font-mono-code text-[11px] text-[#C1CBB9]">
                  {evt.zone_count} Zones • {evt.shift_count} Shifts
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[rgba(201,244,90,0.12)]">
                <Link
                  to={`/app/organizer/events/${evt.id}`}
                  className="inline-flex items-center gap-1 rounded-full border border-[rgba(201,244,90,0.3)] px-3 py-1 text-xs font-semibold text-[#C9F45A] hover:bg-[#183522]"
                >
                  Operations <ArrowUpRight className="h-3 w-3" />
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingEvent(evt);
                    setEditTitle(evt.title);
                    setEditLocation(evt.location_name);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    updateEvent.mutate({
                      id: evt.id,
                      payload: { status: evt.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" },
                    })
                  }
                >
                  {evt.status === "PUBLISHED" ? "Set Draft" : "Publish"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Title & Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
              {events.map((evt) => (
                <tr key={evt.id} className="hover:bg-[#183522]/40">
                  <td className="px-4 py-3 font-mono-code text-xs text-[#C9F45A]">{evt.event_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#F2F0D9]">{evt.title}</div>
                    <div className="text-xs text-[#A6B49D]">{evt.location_name}</div>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={evt.status} /></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Link
                      to={`/app/organizer/events/${evt.id}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[rgba(201,244,90,0.3)] px-3 py-1 text-xs font-semibold text-[#C9F45A] hover:bg-[#183522]"
                    >
                      Operations <ArrowUpRight className="h-3 w-3" />
                    </Link>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingEvent(evt);
                        setEditTitle(evt.title);
                        setEditLocation(evt.location_name);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateEvent.mutate({
                          id: evt.id,
                          payload: { status: evt.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" },
                        })
                      }
                    >
                      {evt.status === "PUBLISHED" ? "Set Draft" : "Publish"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!editingEvent} onClose={() => setEditingEvent(null)} title={`Edit ${editingEvent?.event_code ?? "Event"}`}>
        {editingEvent && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs uppercase text-[#A6B49D] mb-1">Event Title</label>
              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
            </div>
            <div>
              <label className="block text-xs uppercase text-[#A6B49D] mb-1">Location</label>
              <input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} className="w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
            </div>
            <div className="flex justify-between pt-2">
              <Button
                variant="danger"
                size="sm"
                onClick={() => updateEvent.mutate({ id: editingEvent.id, payload: { status: "CANCELLED" } })}
              >
                Cancel Event
              </Button>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditingEvent(null)}>Close</Button>
                <Button
                  size="sm"
                  disabled={!editTitle || !editLocation || updateEvent.isPending}
                  onClick={() => updateEvent.mutate({ id: editingEvent.id, payload: { title: editTitle, location_name: editLocation } })}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function OrganizerZonesPage() {
  const queryClient = useQueryClient();
  const [eventId, setEventId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const { data: eventsData } = useQuery({
    queryKey: ["organizer-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });
  const { data: mapData, isLoading } = useQuery({
    queryKey: ["organizer-zones-map"],
    queryFn: async () => (await api.get<{ zones: ZoneMapRow[] }>("/zones/map/")).data,
  });

  const createZone = useMutation({
    mutationFn: async () => (await api.post("/zones/", { event: eventId, name, description })).data,
    onSuccess: () => {
      toast.success("Zone created.");
      setName("");
      setDescription("");
      queryClient.invalidateQueries({ queryKey: ["organizer-zones-map"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const zones = mapData?.zones ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Zone Staffing & Management</h1>

      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#F2F0D9]">Add Operational Zone</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]">
            <option value="">Select Event</option>
            {(eventsData?.results ?? []).map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.event_code} — {ev.title}</option>
            ))}
          </select>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Zone name" className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <Button onClick={() => createZone.mutate()} disabled={!eventId || !name || createZone.isPending}>
            Create Zone
          </Button>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : zones.length === 0 ? (
        <EmptyState title="No zones created" description="Add a zone above to organize shifts and Zone Leads." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {zones.map((zm) => (
            <div key={zm.id} className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-code text-xs text-[#C9F45A]">{zm.zone_code}</span>
                {zm.staffing_pct < 50 ? <Badge tone="warning">Understaffed</Badge> : <Badge tone="live">Staffed</Badge>}
              </div>
              <div>
                <h3 className="font-semibold text-[#F2F0D9]">{zm.name}</h3>
                <div className="text-xs text-[#A6B49D]">{zm.event_title}</div>
              </div>
              <CapacityIndicator confirmed={zm.confirmed_count} capacity={Math.max(1, zm.capacity)} />
              <div className="text-xs text-[#C1CBB9]">Checked in: {zm.checked_in_count}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OrganizerShiftsPage({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const [eventId, setEventId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [title, setTitle] = useState("");
  const [capacity, setCapacity] = useState(5);
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [newZoneName, setNewZoneName] = useState("");

  const { data: eventsData } = useQuery({
    queryKey: ["organizer-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });
  const { data: zonesData } = useQuery({
    queryKey: ["organizer-zones", eventId],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/", { params: eventId ? { event: eventId } : {} })).data,
  });
  const { data: shiftsData, isLoading } = useQuery({
    queryKey: ["organizer-shifts"],
    queryFn: async () => (await api.get<PaginatedResponse<ShiftItem>>("/shifts/")).data,
  });

  const createZone = useMutation({
    mutationFn: async () => (await api.post("/zones/", { event: eventId, name: newZoneName })).data,
    onSuccess: () => {
      toast.success("Zone created.");
      setNewZoneName("");
      queryClient.invalidateQueries({ queryKey: ["organizer-zones"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const createShift = useMutation({
    mutationFn: async () =>
      (
        await api.post("/shifts/", {
          event: eventId,
          zone: zoneId,
          title,
          capacity: Number(capacity),
          start_at: new Date(startAt).toISOString(),
          end_at: new Date(endAt).toISOString(),
          status: "PUBLISHED",
        })
      ).data,
    onSuccess: () => {
      toast.success("Shift created.");
      setTitle("");
      queryClient.invalidateQueries({ queryKey: ["organizer-shifts"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const adjustCapacity = useMutation({
    mutationFn: async ({ id, newCapacity }: { id: string; newCapacity: number }) =>
      (await api.patch(`/shifts/${id}/`, { capacity: newCapacity })).data,
    onSuccess: (updated: ShiftItem) => {
      if (updated.is_over_capacity) {
        toast.warning(`CP-5 Over-Capacity Active: ${updated.confirmed_count}/${updated.capacity} preserved.`);
      } else {
        toast.success("Shift capacity updated.");
      }
      queryClient.invalidateQueries({ queryKey: ["organizer-shifts"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const shifts = shiftsData?.results ?? [];

  return (
    <div className="space-y-6">
      {!embedded && (
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Shift Management</h1>
      )}

      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#F2F0D9]">Create Zone / Shift</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]">
            <option value="">Select Event</option>
            {(eventsData?.results ?? []).map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.event_code} — {ev.title}</option>
            ))}
          </select>
          <div className="flex gap-2 sm:col-span-2">
            <input value={newZoneName} onChange={(e) => setNewZoneName(e.target.value)} placeholder="New zone name (optional)" className="flex-1 rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
            <Button
              variant="outline"
              size="sm"
              onClick={() => createZone.mutate()}
              disabled={!eventId || !newZoneName || createZone.isPending}
            >
              + Add Zone
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 pt-2 border-t border-[rgba(201,244,90,0.12)]">
          <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]">
            <option value="">Select Zone</option>
            {(zonesData?.results ?? []).map((z) => (
              <option key={z.id} value={z.id}>{z.zone_code} — {z.name}</option>
            ))}
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Shift title" className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <div className="flex gap-2">
            <input type="number" min={1} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} className="w-24 rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
            <Button
              onClick={() => createShift.mutate()}
              disabled={!eventId || !zoneId || !title || !startAt || !endAt || createShift.isPending}
              className="flex-1"
            >
              Add Shift
            </Button>
          </div>
          <input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <input type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : shifts.length === 0 ? (
        <EmptyState title="No shifts yet" description="Create a shift above." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Shift & Zone</th>
                <th className="px-4 py-3">Capacity</th>
                <th className="px-4 py-3">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
              {shifts.map((sh) => (
                <tr key={sh.id} className="hover:bg-[#183522]/40">
                  <td className="px-4 py-3 font-mono-code text-xs text-[#C9F45A]">{sh.shift_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#F2F0D9]">{sh.title}</div>
                    <div className="text-xs text-[#A6B49D]">{sh.event_title} • {sh.zone_name}</div>
                  </td>
                  <td className="px-4 py-3 font-mono-code text-[#C9F45A]">
                    <div>{sh.confirmed_count} / {sh.capacity}</div>
                    {sh.is_over_capacity && <Badge tone="warning">OVER CAPACITY (CP-5)</Badge>}
                  </td>
                  <td className="px-4 py-3 text-xs space-x-2">
                    <StatusBadge status={sh.status} />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => adjustCapacity.mutate({ id: sh.id, newCapacity: Math.max(1, sh.capacity - 1) })}
                    >
                      -1 Cap
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => adjustCapacity.mutate({ id: sh.id, newCapacity: sh.capacity + 1 })}
                    >
                      +1 Cap
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function OrganizerRosterPage() {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["organizer-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const signups = (data?.results ?? []).filter((s) =>
    !search || `${s.volunteer_name} ${s.volunteer_code} ${s.shift_title}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Volunteer Roster</h1>
      <SearchFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search volunteers or shifts..." />
      {signups.length === 0 ? (
        <EmptyState title="No volunteer signups" description="Registrations for your events will appear here." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Volunteer</th>
                <th className="px-4 py-3">Shift & Zone</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
              {signups.map((s) => (
                <tr key={s.id} className="hover:bg-[#183522]/40">
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#F2F0D9]">{s.volunteer_name}</div>
                    <div className="font-mono-code text-xs text-[#C9F45A]">{s.volunteer_code}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-[#F2F0D9]">{s.shift_title}</div>
                    <div className="text-xs text-[#A6B49D]">{s.event_title} • {s.zone_name}</div>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function OrganizerCapacityPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Shift Planner</h1>
        <p className="text-sm text-[#C1CBB9]">Weekly/Month calendar, zone grouping, capacity progress, and CP-5 over-capacity governance.</p>
      </div>
      <LiveShiftPlanner mode="app" />
      <OrganizerShiftsPage embedded />
    </div>
  );
}

export function OrganizerAttendancePage() {
  const queryClient = useQueryClient();
  const [eventFilter, setEventFilter] = useState("");
  const [shiftFilter, setShiftFilter] = useState("");

  const { data: eventsData } = useQuery({
    queryKey: ["organizer-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });
  const { data, isLoading } = useQuery({
    queryKey: ["organizer-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });

  const markAttendance = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      (await api.patch(`/attendance/${id}/`, { status })).data,
    onSuccess: () => {
      toast.success("Attendance updated.");
      queryClient.invalidateQueries({ queryKey: ["organizer-attendance"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const allRows = data?.results ?? [];
  const shiftCodes = Array.from(new Set(allRows.map((r) => r.shift_code)));
  const rows = allRows.filter((r) => {
    if (shiftFilter && r.shift_code !== shiftFilter) return false;
    if (eventFilter && !r.shift_title.toLowerCase().includes(eventFilter.toLowerCase()) && !r.zone_name.toLowerCase().includes(eventFilter.toLowerCase())) {
      return true;
    }
    return true;
  });

  const present = rows.filter((r) => r.status === "CHECKED_IN" || r.status === "COMPLETED").length;
  const noShow = rows.filter((r) => r.status === "NO_SHOW").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Event Attendance</h1>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by event"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#102719] px-3 py-1.5 text-xs text-[#F2F0D9]"
          >
            <option value="">All Events</option>
            {(eventsData?.results ?? []).map((ev) => (
              <option key={ev.id} value={ev.title}>{ev.event_code} — {ev.title}</option>
            ))}
          </select>
          <select
            aria-label="Filter by shift"
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#102719] px-3 py-1.5 text-xs text-[#F2F0D9]"
          >
            <option value="">All Shifts</option>
            {shiftCodes.map((sc) => (
              <option key={sc} value={sc}>{sc}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricWidget label="Filtered Records" value={rows.length} />
        <MetricWidget label="Present / Completed" value={present} />
        <MetricWidget label="No-Show" value={noShow} accent="amber" />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No attendance records" description="Attendance entries appear when volunteers sign up." />
      ) : (
        <div className="space-y-2.5">
          {rows.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-4">
              <div>
                <div className="font-mono-code text-xs text-[#C9F45A]">{a.attendance_code} • {a.shift_code}</div>
                <div className="font-medium text-[#F2F0D9]">{a.volunteer_name}</div>
                <div className="text-xs text-[#A6B49D]">{a.shift_title} • {a.zone_name}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.status} />
                <Button size="sm" onClick={() => markAttendance.mutate({ id: a.id, status: "CHECKED_IN" })}>Check In</Button>
                <Button variant="secondary" size="sm" onClick={() => markAttendance.mutate({ id: a.id, status: "COMPLETED" })}>Complete</Button>
                <Button variant="danger" size="sm" onClick={() => markAttendance.mutate({ id: a.id, status: "NO_SHOW" })}>No Show</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OrganizerAnnouncementsPage() {
  const queryClient = useQueryClient();
  const [eventId, setEventId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<"INFO" | "WARNING" | "URGENT">("INFO");

  const { data: eventsData } = useQuery({
    queryKey: ["organizer-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });
  const { data: annData, isLoading } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => (await api.get<PaginatedResponse<AnnouncementItem>>("/announcements/")).data,
  });

  const postAnn = useMutation({
    mutationFn: async () => (await api.post("/announcements/", { event: eventId, title, body, priority })).data,
    onSuccess: () => {
      toast.success("Announcement broadcast.");
      setTitle("");
      setBody("");
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const items = annData?.results ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Event Announcements</h1>
      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]">
            <option value="">Select Event</option>
            {(eventsData?.results ?? []).map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.event_code} — {ev.title}</option>
            ))}
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement title" className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <select value={priority} onChange={(e) => setPriority(e.target.value as "INFO" | "WARNING" | "URGENT")} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]">
            <option value="INFO">INFO</option>
            <option value="WARNING">WARNING</option>
            <option value="URGENT">URGENT</option>
          </select>
        </div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message to event participants..." rows={2} className="w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
        <Button onClick={() => postAnn.mutate()} disabled={!eventId || !title || !body || postAnn.isPending}>
          Broadcast Announcement
        </Button>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : items.length === 0 ? (
        <EmptyState title="No announcements" description="Broadcasted announcements will appear here." />
      ) : (
        <div className="space-y-2.5">
          {items.map((a) => (
            <div key={a.id} className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-4">
              <div className="flex justify-between text-xs">
                <span className="font-mono-code text-[#C9F45A]">{a.announcement_code} • {a.event_title}</span>
                <StatusBadge status={a.priority} />
              </div>
              <div className="mt-1 font-semibold text-[#F2F0D9]">{a.title}</div>
              <div className="text-xs text-[#C1CBB9] mt-0.5">{a.body}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OrganizerAnalyticsPage() {
  const [copilotQuery, setCopilotQuery] = useState("Show understaffed open shifts");
  const { data: cc, isLoading } = useQuery({
    queryKey: ["organizer-analytics-cc"],
    queryFn: async () => (await api.get<CommandCenterData>("/analytics/command-center/")).data,
  });
  const { data: mapData } = useQuery({
    queryKey: ["organizer-analytics-zones"],
    queryFn: async () => (await api.get<{ zones: ZoneMapRow[] }>("/zones/map/")).data,
  });

  const copilotMutation = useMutation({
    mutationFn: async (query: string) =>
      (await api.post<{ engine: string; summary: string; data: Record<string, unknown>[] }>("/analytics/copilot/query/", { query })).data,
    onError: (err) => toast.error(extractApiError(err)),
  });

  const attCounts = cc?.attendance_counts ?? { expected: 0, checked_in: 0, completed: 0, no_show: 0 };
  const zones = mapData?.zones ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Operations Analytics</h1>

      <div className="grid gap-6 lg:grid-cols-12">
        <ChartPanel title="Zone Staffing Efficiency" subtitle="Confirmed vs zone shift capacity" className="lg:col-span-6" isLoading={isLoading} isEmpty={zones.length === 0}>
          <InteractiveBarChart
            data={zones.map((z) => ({
              label: `${z.zone_code} • ${z.name}`,
              value: z.confirmed_count,
              max: Math.max(1, z.capacity),
              tone: z.staffing_pct < 50 ? "amber" : "lime",
            }))}
          />
        </ChartPanel>

        <ChartPanel title="Attendance Summary" subtitle="Scoped attendance status counts" className="lg:col-span-6" isLoading={isLoading}>
          <InteractiveDonutChart
            segments={[
              { label: "Checked In", value: attCounts.checked_in, color: "#C9F45A" },
              { label: "Completed", value: attCounts.completed, color: "#B6DC51" },
              { label: "Expected", value: attCounts.expected, color: "#A6B49D" },
              { label: "No Show", value: attCounts.no_show, color: "#EF4444" },
            ]}
            centerLabel="Total"
            centerValue={attCounts.checked_in + attCounts.completed + attCounts.expected + attCounts.no_show}
          />
        </ChartPanel>
      </div>

      {/* Rule-based Operations Copilot */}
      <div className="rounded-2xl border border-[rgba(201,244,90,0.2)] bg-[#102719] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-[#C9F45A]" />
          <h2 className="text-sm font-semibold text-[#F2F0D9]">Rule-Based Operations Copilot</h2>
          <Badge tone="neutral">rule-based-v1</Badge>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            value={copilotQuery}
            onChange={(e) => setCopilotQuery(e.target.value)}
            placeholder="Ask about understaffed shifts, missing check-ins, or CP-5 over-capacity..."
            className="flex-1 rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2 text-sm text-[#F2F0D9]"
          />
          <Button onClick={() => copilotMutation.mutate(copilotQuery)} disabled={copilotMutation.isPending}>
            {copilotMutation.isPending ? "Querying..." : "Run Query"}
          </Button>
        </div>
        {copilotMutation.data && (
          <div className="rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#09180F] p-4 text-xs space-y-2">
            <div className="font-semibold text-[#C9F45A]">{copilotMutation.data.summary}</div>
            <div className="text-[#C1CBB9] font-mono-code">
              Matched {copilotMutation.data.data.length} record(s)
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
