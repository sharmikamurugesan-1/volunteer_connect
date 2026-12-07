import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type {
  AnalyticsSummary,
  AttendanceItem,
  AuditLogItem,
  EventItem,
  PaginatedResponse,
  ShiftItem,
  SignupItem,
} from "@/types/domain";

interface CommandCenterResponse {
  attendance_counts: {
    expected: number;
    checked_in: number;
    completed: number;
    no_show: number;
  };
  active_volunteers: number;
  pending_role_approvals: number;
  total_users?: number;
  role_distribution?: {
    volunteer: number;
    organizer: number;
    zone_lead: number;
    administrator: number;
  } | null;
  shift_occupancy: Array<{
    shift_code: string;
    title: string;
    zone_name: string;
    confirmed_count: number;
    capacity: number;
    is_over_capacity: boolean;
  }>;
  last_activity: Array<{
    action: string;
    target_model: string;
    result: string;
    created_at: string;
  }>;
}

function PageHead({
  eyebrow,
  title,
  desc,
  actions,
}: {
  eyebrow: string;
  title: string;
  desc: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
      <div>
        <div className="vc-eyebrow">{eyebrow}</div>
        <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
          {title}
        </h1>
        <p className="text-[12px] text-[#91a99f] m-0">{desc}</p>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

function KpiCard({
  label,
  value,
  note,
  icon,
  iconColor = "text-[#70d6c0] bg-[rgba(112,214,192,0.08)]",
}: {
  label: string;
  value: string | number;
  note: string;
  icon: string;
  iconColor?: string;
}) {
  return (
    <div className="vc-card vc-kpi">
      <div className="vc-kpi-top">
        <span>{label}</span>
        <span className={`vc-kpi-icon ${iconColor}`}>{icon}</span>
      </div>
      <div className="vc-kpi-value">{value}</div>
      <div className="vc-kpi-note">{note}</div>
    </div>
  );
}

function ProgressBar({ filled, capacity }: { filled: number; capacity: number }) {
  const pct = capacity > 0 ? Math.min(100, Math.round((filled / capacity) * 100)) : 0;
  return (
    <div className="vc-track">
      <div className="vc-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isAdmin = user?.role === "ADMINISTRATOR";
  const isOrganizer = user?.role === "ORGANIZER";
  const isZoneLead = user?.role === "ZONE_LEAD";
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

  const { data: summary } = useQuery({
    queryKey: ["app-analytics-summary"],
    queryFn: async () => (await api.get<AnalyticsSummary>("/analytics/summary/")).data,
    enabled: isStaff,
  });

  const { data: commandCenter } = useQuery({
    queryKey: ["app-command-center"],
    queryFn: async () => (await api.get<CommandCenterResponse>("/analytics/command-center/")).data,
    enabled: isStaff,
  });

  const { data: auditData } = useQuery({
    queryKey: ["app-audit-preview"],
    queryFn: async () => (await api.get<PaginatedResponse<AuditLogItem>>("/audit-logs/")).data,
    enabled: isAdmin,
  });

  const reviewSignupMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "CONFIRMED" | "REJECTED" }) =>
      api.patch(`/signups/${id}/`, { status }),
    onSuccess: (_, vars) => {
      toast.success(`Signup ${vars.status === "CONFIRMED" ? "approved" : "rejected"}.`);
      qc.invalidateQueries({ queryKey: ["app-signups"] });
      qc.invalidateQueries({ queryKey: ["app-shifts"] });
      qc.invalidateQueries({ queryKey: ["app-analytics-summary"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Failed to update signup.")),
  });

  const events = eventsData?.results ?? [];
  const shifts = shiftsData?.results ?? [];
  const signups = signupsData?.results ?? [];
  const attendance = attendanceData?.results ?? [];
  const auditLogs = (auditData?.results ?? []).slice(0, 4);

  const confirmedSignups = useMemo(
    () => signups.filter((s) => s.status === "CONFIRMED"),
    [signups]
  );
  const pendingSignups = useMemo(
    () => signups.filter((s) => s.status === "CONFIRMED"),
    [signups]
  );
  const openSlots = useMemo(
    () => shifts.reduce((acc, s) => acc + Math.max(0, s.capacity - s.confirmed_count), 0),
    [shifts]
  );

  if (eventsLoading || shiftsLoading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton rows={4} />
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  // 1. ADMINISTRATOR COMMAND CENTER
  if (isAdmin) {
    const dist = commandCenter?.role_distribution;
    const totalAccounts =
      commandCenter?.total_users ??
      (dist ? dist.volunteer + dist.organizer + dist.zone_lead + dist.administrator : 0);
    const volCount = dist?.volunteer ?? 0;
    const orgCount = dist?.organizer ?? 0;
    const zlCount = dist?.zone_lead ?? 0;
    const admCount = dist?.administrator ?? 0;

    const pct = (n: number) => (totalAccounts > 0 ? Math.round((n / totalAccounts) * 100) : 0);
    const p1 = pct(volCount);
    const p2 = p1 + pct(orgCount);
    const p3 = p2 + pct(zlCount);

    const occupancyList =
      commandCenter?.shift_occupancy?.slice(0, 4) ??
      shifts.slice(0, 4).map((s) => ({
        shift_code: s.shift_code,
        title: s.title,
        zone_name: s.zone_name,
        confirmed_count: s.confirmed_count,
        capacity: s.capacity,
        is_over_capacity: s.is_over_capacity,
      }));

    return (
      <div>
        <PageHead
          eyebrow="PLATFORM GOVERNANCE"
          title="Administrator Command Center"
          desc="Monitor users, events and live shift operations."
          actions={
            <>
              <Link to="/app/events">
                <Button variant="secondary">View Events</Button>
              </Link>
              <Link to="/app/shifts">
                <Button variant="primary">＋ Create Shift</Button>
              </Link>
            </>
          }
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
          <KpiCard
            label="Total Users"
            value={totalAccounts}
            note={`${commandCenter?.pending_role_approvals ?? 0} pending approvals`}
            icon="♙"
          />
          <KpiCard
            label="Total Events"
            value={summary?.total_events ?? events.length}
            note={`${summary?.active_signups ?? confirmedSignups.length} active signups`}
            icon="▦"
          />
          <KpiCard
            label="Active Shifts"
            value={summary?.total_shifts ?? shifts.length}
            note={`${shifts.filter((s) => s.status === "PUBLISHED").length} published`}
            icon="◷"
            iconColor="text-[#9db9ef] bg-[rgba(157,185,239,0.08)]"
          />
          <KpiCard
            label="Platform Fill Rate"
            value={`${summary?.fill_rate_pct ?? 0}%`}
            note="Across published events"
            icon="◉"
            iconColor="text-[#b6a8e8] bg-[rgba(182,168,232,0.08)]"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.25fr] gap-4 mb-4">
          {/* Role Distribution Donut */}
          <div className="vc-card">
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">Role Distribution</h3>
            <p className="text-[10px] text-[#91a99f] mt-1 mb-4">
              Authenticated user breakdown by role
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-[138px_1fr] items-center gap-4">
              <div
                className="w-[128px] h-[128px] rounded-full grid place-items-center relative mx-auto"
                style={{
                  background: `conic-gradient(#c5e88a 0 ${p1}%, #70d6c0 ${p1}% ${p2}%, #9db9ef ${p2}% ${p3}%, #e8d6b5 ${p3}% 100%)`,
                }}
              >
                <div className="absolute inset-[17px] rounded-full bg-[#123027]" />
                <div className="relative z-10 text-center">
                  <strong className="block font-display text-[22px] text-[#e9f2ed]">
                    {totalAccounts}
                  </strong>
                  <span className="text-[8px] text-[#91a99f] tracking-[1px]">ACCOUNTS</span>
                </div>
              </div>
              <div className="grid gap-2">
                {[
                  { label: "Volunteers", count: volCount, color: "#c5e88a" },
                  { label: "Organizers", count: orgCount, color: "#70d6c0" },
                  { label: "Zone Leads", count: zlCount, color: "#9db9ef" },
                  { label: "Administrators", count: admCount, color: "#e8d6b5" },
                ].map((r) => (
                  <div
                    key={r.label}
                    className="flex justify-between items-center bg-[rgba(5,21,16,0.46)] px-2.5 py-2 rounded-[9px] border border-[rgba(139,205,183,0.06)] text-[10px]"
                  >
                    <span className="flex items-center gap-2 text-[#d9e4d6]">
                      <i
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: r.color }}
                      />
                      {r.label}
                    </span>
                    <b className="text-[#e9f2ed]">
                      {r.count} · {pct(r.count)}%
                    </b>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* System-Wide Shift Occupancy */}
          <div className="vc-card">
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
              System-Wide Shift Occupancy
            </h3>
            <p className="text-[10px] text-[#91a99f] mt-1 mb-4">
              Live capacity utilization across upcoming shifts
            </p>
            <div className="grid gap-3.5">
              {occupancyList.length === 0 ? (
                <div className="text-[11px] text-[#91a99f] py-6 text-center">
                  No shifts scheduled yet.
                </div>
              ) : (
                occupancyList.map((s) => (
                  <div key={s.shift_code}>
                    <div className="flex justify-between gap-2 text-[10px] mb-1.5">
                      <span className="text-[#d9e4d6] truncate">
                        {s.shift_code} · {s.title}
                      </span>
                      <span className="text-[#70d6c0] font-extrabold shrink-0">
                        {s.confirmed_count}/{s.capacity}
                      </span>
                    </div>
                    <ProgressBar filled={s.confirmed_count} capacity={s.capacity} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Upcoming Events Table */}
          <div className="vc-card !p-0 overflow-hidden">
            <div className="px-4 py-4 flex justify-between items-center gap-3">
              <div>
                <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
                  Upcoming Events
                </h3>
                <p className="text-[10px] text-[#91a99f] mt-1 m-0">
                  Published and scheduled events
                </p>
              </div>
              <Link to="/app/events">
                <Button variant="ghost" size="sm">
                  View all →
                </Button>
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-2.5">
                      Event
                    </th>
                    <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-2.5">
                      Date
                    </th>
                    <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-2.5">
                      Location
                    </th>
                    <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-2.5">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {events.slice(0, 5).map((e) => (
                    <tr
                      key={e.id}
                      className="border-t border-[rgba(139,205,183,0.09)] hover:bg-[rgba(190,242,100,0.025)]"
                    >
                      <td className="px-4 py-3 text-[11px] font-semibold text-[#e9f2ed]">
                        {e.title}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-[#d9e4d6] whitespace-nowrap">
                        {new Date(e.start_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-[#91a99f]">{e.location_name}</td>
                      <td className="px-4 py-3">
                        <Badge tone={e.status === "PUBLISHED" ? "live" : "warning"}>
                          {e.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Activity Timeline */}
          <div className="vc-card">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
                  Recent Activity
                </h3>
                <p className="text-[10px] text-[#91a99f] mt-1 m-0">Latest platform updates</p>
              </div>
              <Link to="/app/audit-logs">
                <Button variant="ghost" size="sm">
                  Audit logs →
                </Button>
              </Link>
            </div>
            <div className="grid">
              {(auditLogs.length > 0 ? auditLogs : []).map((l) => (
                <div key={l.id} className="vc-timeline-item">
                  <div className="vc-timeline-dot" />
                  <div>
                    <strong className="text-[11px] text-[#e9f2ed]">{l.action}</strong>
                    <p className="text-[10px] text-[#91a99f] my-1">
                      {l.target_model} · {l.actor_email || "System"}
                    </p>
                    <span className="text-[10px] text-[#91a99f]">
                      {new Date(l.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · {l.result}
                    </span>
                  </div>
                </div>
              ))}
              {auditLogs.length === 0 && (
                <div className="text-[11px] text-[#91a99f] py-6 text-center">
                  No recent audit entries.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. ORGANIZER DASHBOARD
  if (isOrganizer) {
    return (
      <div>
        <PageHead
          eyebrow="VOLUNTEER OPERATIONS"
          title="Organizer Dashboard"
          desc="Coordinate your events, shifts and volunteer requests."
          actions={
            <Link to="/app/shifts">
              <Button variant="primary">＋ Shift Planner</Button>
            </Link>
          }
        />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
          <KpiCard label="My Events" value={events.length} note="Assigned events" icon="▦" />
          <KpiCard label="Active Shifts" value={shifts.length} note="Scheduled shifts" icon="◷" />
          <KpiCard
            label="Pending Signups"
            value={pendingSignups.length}
            note="Require review"
            icon="☷"
          />
          <KpiCard label="Available Slots" value={openSlots} note="Across your shifts" icon="＋" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="vc-card">
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">My Events</h3>
            <p className="text-[10px] text-[#91a99f] mt-1 mb-3">Events under your coordination</p>
            {events.slice(0, 5).map((e) => {
              const eventShifts = shifts.filter((s) => s.event === e.id);
              const filled = eventShifts.reduce((a, s) => a + s.confirmed_count, 0);
              const cap = eventShifts.reduce((a, s) => a + s.capacity, 0);
              return (
                <div key={e.id} className="py-3 border-b border-[rgba(139,205,183,0.12)] last:border-b-0">
                  <div className="flex justify-between items-center">
                    <b className="text-[12px] text-[#e9f2ed]">{e.title}</b>
                    <Badge tone={e.status === "PUBLISHED" ? "live" : "warning"}>{e.status}</Badge>
                  </div>
                  <div className="text-[10px] text-[#91a99f] mt-1 mb-2">
                    {new Date(e.start_at).toLocaleDateString()} · {e.location_name}
                  </div>
                  <ProgressBar filled={filled} capacity={cap || 1} />
                </div>
              );
            })}
          </div>

          <div className="vc-card">
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
              Pending Approvals
            </h3>
            <p className="text-[10px] text-[#91a99f] mt-1 mb-3">
              Volunteer requests awaiting review
            </p>
            {pendingSignups.length === 0 ? (
              <div className="text-[11px] text-[#91a99f] py-8 text-center">
                All volunteer signups have been reviewed.
              </div>
            ) : (
              pendingSignups.slice(0, 5).map((s) => (
                <div
                  key={s.id}
                  className="py-3 border-b border-[rgba(139,205,183,0.12)] last:border-b-0 flex items-center justify-between gap-3"
                >
                  <div>
                    <b className="text-[12px] text-[#e9f2ed]">{s.volunteer_name}</b>
                    <div className="text-[10px] text-[#91a99f] mt-0.5">
                      {s.shift_title} · {s.signup_code}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => reviewSignupMutation.mutate({ id: s.id, status: "CONFIRMED" })}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => reviewSignupMutation.mutate({ id: s.id, status: "REJECTED" })}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. ZONE LEAD DASHBOARD
  if (isZoneLead) {
    const present = attendance.filter(
      (a) => a.status === "CHECKED_IN" || a.status === "COMPLETED"
    ).length;
    const absent = attendance.filter((a) => a.status === "NO_SHOW").length;
    const expected = attendance.filter((a) => a.status === "EXPECTED").length;

    return (
      <div>
        <PageHead
          eyebrow="ZONE OPERATIONS"
          title="Zone Operations"
          desc="Monitor your assigned zone and volunteer team."
        />
        <div className="vc-card mb-4 flex justify-between items-center">
          <div>
            <div className="vc-eyebrow">ASSIGNED AREA</div>
            <h2 className="font-display text-[22px] font-bold text-[#e9f2ed] mt-1 mb-0">
              {shifts[0]?.zone_name || "Assigned Zone"}
            </h2>
          </div>
          <Badge tone="live">Active</Badge>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
          <KpiCard
            label="Volunteers"
            value={commandCenter?.active_volunteers ?? confirmedSignups.length}
            note="Assigned to your zone"
            icon="♙"
          />
          <KpiCard label="Active Shifts" value={shifts.length} note="Upcoming operations" icon="◷" />
          <KpiCard label="Present Today" value={present} note="Attendance recorded" icon="✓" />
          <KpiCard label="Pending Items" value={expected} note="Awaiting check-in" icon="◌" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="vc-card">
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
              Zone Shifts
            </h3>
            <p className="text-[10px] text-[#91a99f] mt-1 mb-3">Your assigned shift operations</p>
            {shifts.slice(0, 5).map((s) => (
              <div key={s.id} className="py-3 border-b border-[rgba(139,205,183,0.12)] last:border-b-0">
                <div className="text-[11px] font-bold text-[#e9f2ed]">{s.title}</div>
                <div className="text-[10px] text-[#91a99f] mt-1 mb-2">
                  {new Date(s.start_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} –{" "}
                  {new Date(s.end_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ·{" "}
                  {s.confirmed_count}/{s.capacity} assigned
                </div>
                <ProgressBar filled={s.confirmed_count} capacity={s.capacity} />
              </div>
            ))}
          </div>

          <div className="vc-card">
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
              Attendance Snapshot
            </h3>
            <p className="text-[10px] text-[#91a99f] mt-1 mb-3">Zone volunteer attendance</p>
            <div className="vc-kpi-value">
              {present} / {attendance.length || 1}
            </div>
            <div className="text-[11px] text-[#91a99f] mb-3">Volunteers marked present</div>
            <ProgressBar filled={present} capacity={attendance.length || 1} />
            <div className="mt-4 space-y-2 text-[11px]">
              <div className="flex justify-between py-2 border-b border-[rgba(139,205,183,0.1)]">
                <span>Present</span>
                <Badge tone="live">{present}</Badge>
              </div>
              <div className="flex justify-between py-2 border-b border-[rgba(139,205,183,0.1)]">
                <span>No Show</span>
                <Badge tone="danger">{absent}</Badge>
              </div>
              <div className="flex justify-between py-2">
                <span>Not checked in</span>
                <Badge tone="warning">{expected}</Badge>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. VOLUNTEER DASHBOARD
  const nextSignup = confirmedSignups[0];
  const completedCount = attendance.filter((a) => a.status === "COMPLETED").length;

  return (
    <div>
      <PageHead
        eyebrow="VOLUNTEER OPERATIONS"
        title={`Welcome Back, ${user?.full_name?.split(" ")[0] || "Volunteer"}`}
        desc="Here is your volunteering overview."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <KpiCard
          label="Upcoming Shifts"
          value={confirmedSignups.length}
          note="Your next assignments"
          icon="◷"
        />
        <KpiCard
          label="Approved Signups"
          value={confirmedSignups.length}
          note="Confirmed shifts"
          icon="✓"
        />
        <KpiCard
          label="Rejected / Withdrawn"
          value={signups.filter((s) => s.status === "REJECTED" || s.status === "WITHDRAWN").length}
          note="Inactive requests"
          icon="◌"
        />
        <KpiCard
          label="Completed Shifts"
          value={completedCount}
          note="Your contribution"
          icon="♡"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">Your Next Shift</h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-3">Your next confirmed assignment</p>
          {nextSignup ? (
            <>
              <h2 className="font-display text-[20px] font-bold text-[#e9f2ed] my-3">
                {nextSignup.shift_title}
              </h2>
              <div className="text-[11px] text-[#91a99f] space-y-1.5 mb-3">
                <div>▦ &nbsp; {nextSignup.event_title}</div>
                <div>◷ &nbsp; {new Date(nextSignup.shift_start_at).toLocaleString()}</div>
                <div>⌖ &nbsp; {nextSignup.zone_name}</div>
              </div>
              <Badge tone="live">Approved</Badge>
              <div className="mt-4">
                <Link to="/app/schedule">
                  <Button variant="primary">View My Schedule →</Button>
                </Link>
              </div>
            </>
          ) : (
            <div className="py-6">
              <p className="text-[12px] text-[#91a99f] mb-4">
                You don't have an upcoming confirmed shift yet.
              </p>
              <Link to="/app/shifts">
                <Button variant="primary">Find Available Shifts →</Button>
              </Link>
            </div>
          )}
        </div>

        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
            Recommended Opportunities
          </h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-3">Explore upcoming ways to help</p>
          {events.slice(0, 3).map((e) => (
            <div
              key={e.id}
              className="py-3 border-b border-[rgba(139,205,183,0.12)] last:border-b-0 flex items-center justify-between gap-3"
            >
              <div>
                <b className="text-[12px] text-[#e9f2ed]">{e.title}</b>
                <div className="text-[10px] text-[#91a99f] mt-1">
                  {new Date(e.start_at).toLocaleDateString()} · {e.location_name}
                </div>
              </div>
              <Link to="/app/shifts">
                <Button variant="secondary" size="sm">
                  Explore shifts
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
