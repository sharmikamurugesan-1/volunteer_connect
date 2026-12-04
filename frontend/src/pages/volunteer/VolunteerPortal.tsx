import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  QrCode,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { LiveShiftPlanner } from "@/components/LiveShiftPlanner";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { ChartPanel, InteractiveBarChart, InteractiveDonutChart } from "@/components/ui/Charts";
import {
  ActivityTimeline,
  CapacityIndicator,
  ConfirmationDialog,
  LoadingSkeleton,
  MetricWidget,
  SearchFilterBar,
  StatusBadge,
} from "@/components/ui/DataWidgets";
import type {
  AnnouncementItem,
  AttendanceItem,
  NotificationItem,
  PaginatedResponse,
  ShiftItem,
  SignupItem,
  VolunteerProfile,
} from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

interface EngagementData {
  verified_hours: number;
  completed_shifts: number;
  achievements: { code: string; title: string; earned: boolean }[];
  certificate: { eligible: boolean; certificate_code: string | null; verified_hours: number };
}

interface WaitlistItem {
  id: string;
  shift: string;
  shift_code: string;
  shift_title: string;
  status: string;
  created_at: string;
}

export function VolunteerDashboard() {
  const { user, volunteerProfile } = useAuth();
  const queryClient = useQueryClient();

  const { data: signupsData, isLoading } = useQuery({
    queryKey: ["my-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });
  const { data: attendanceData } = useQuery({
    queryKey: ["my-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });
  const { data: notifData } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get<PaginatedResponse<NotificationItem>>("/notifications/")).data,
  });
  const { data: annData } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => (await api.get<PaginatedResponse<AnnouncementItem>>("/announcements/")).data,
  });
  const { data: engagement } = useQuery({
    queryKey: ["volunteer-engagement"],
    queryFn: async () => (await api.get<EngagementData>("/volunteers/me/engagement/")).data,
  });
  const { data: recData } = useQuery({
    queryKey: ["shift-recommendations"],
    queryFn: async () => (await api.get<{ recommendations: ShiftItem[] }>("/shifts/recommendations/")).data,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => (await api.post(`/notifications/${id}/read/`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const quickSignupMutation = useMutation({
    mutationFn: async (shiftId: string) =>
      (
        await api.post(
          "/signups/",
          { shift: shiftId },
          { headers: { "Idempotency-Key": `rec-${shiftId}-${Date.now()}` } }
        )
      ).data,
    onSuccess: () => {
      toast.success("Recommended shift confirmed.");
      queryClient.invalidateQueries({ queryKey: ["my-signups"] });
      queryClient.invalidateQueries({ queryKey: ["shift-recommendations"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const allSignups = signupsData?.results ?? [];
  const confirmed = useMemo(() => allSignups.filter((s) => s.status === "CONFIRMED"), [allSignups]);
  const upcoming = useMemo(
    () =>
      [...confirmed].sort(
        (a, b) => new Date(a.shift_start_at).getTime() - new Date(b.shift_start_at).getTime()
      ),
    [confirmed]
  );
  const nextShift = upcoming[0];

  const attendanceRows = attendanceData?.results ?? [];
  const attendedCount = attendanceRows.filter((a) => a.status === "CHECKED_IN" || a.status === "COMPLETED").length;
  const attendanceRate = attendanceRows.length > 0 ? Math.round((attendedCount / attendanceRows.length) * 100) : 100;

  const notifications = (notifData?.results ?? []).slice(0, 4);
  const announcements = (annData?.results ?? []).slice(0, 3);
  const recommendations = (recData?.recommendations ?? []).slice(0, 3);

  // Weekly calendar buckets (Mon-Sun)
  const weeklyGrid = useMemo(() => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const buckets: Record<string, SignupItem[]> = Object.fromEntries(days.map((d) => [d, []]));
    for (const s of confirmed) {
      const jsDay = new Date(s.shift_start_at).getDay(); // 0=Sun..6=Sat
      const label = days[jsDay === 0 ? 6 : jsDay - 1];
      buckets[label].push(s);
    }
    return days.map((day) => ({ day, items: buckets[day] }));
  }, [confirmed]);

  const statusChartBars = useMemo(() => {
    const eventCounts = new Map<string, number>();
    for (const s of confirmed) {
      eventCounts.set(s.event_title, (eventCounts.get(s.event_title) ?? 0) + 1);
    }
    return Array.from(eventCounts.entries()).map(([label, value]) => ({
      label,
      value,
      tone: "lime" as const,
      meta: "shifts",
    }));
  }, [confirmed]);

  return (
    <div className="space-y-6">
      {/* Compact Header + Next Upcoming Shift Feature Panel */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="font-mono-code text-[11px] uppercase tracking-widest text-[#C9F45A]">
            {volunteerProfile?.volunteer_code ?? "VOLUNTEER"} • PERSONAL OPERATIONS
          </div>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#F2F0D9]">
            Welcome, {user?.full_name}
          </h1>
        </div>
        {engagement?.certificate.eligible && (
          <Badge tone="live" className="self-start lg:self-auto px-3.5 py-1.5 text-xs">
            <Award className="h-3.5 w-3.5" /> Certificate Ready: {engagement.certificate.certificate_code}
          </Badge>
        )}
      </div>

      {nextShift && (
        <div className="rounded-2xl border border-[#C9F45A]/35 bg-gradient-to-r from-[#183522] to-[#102719] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 font-mono-code text-[11px] uppercase tracking-wider text-[#C9F45A]">
              <Clock className="h-3.5 w-3.5" /> Next Upcoming Shift • {nextShift.shift_code}
            </div>
            <div className="font-display text-2xl font-bold uppercase text-[#F2F0D9]">{nextShift.shift_title}</div>
            <div className="text-xs text-[#C1CBB9]">
              {nextShift.event_title} • {nextShift.zone_name} • {new Date(nextShift.shift_start_at).toLocaleString()}
            </div>
          </div>
          <StatusBadge status={nextShift.status} />
        </div>
      )}

      {/* 4 Compact Metric Widgets */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricWidget
          label="Total Signups"
          value={allSignups.length}
          icon={<ClipboardList className="h-4 w-4" />}
          sublabel="All-time registrations"
        />
        <MetricWidget
          label="Upcoming Shifts"
          value={confirmed.length}
          icon={<Calendar className="h-4 w-4" />}
          sublabel="Confirmed schedule slots"
        />
        <MetricWidget
          label="Verified Hours"
          value={engagement?.verified_hours ?? 0}
          decimals={1}
          suffix="h"
          accent="ivory"
          icon={<Clock className="h-4 w-4" />}
          sublabel={`${engagement?.completed_shifts ?? 0} completed shifts`}
        />
        <MetricWidget
          label="Attendance Rate"
          value={attendanceRate}
          suffix="%"
          icon={<CheckCircle2 className="h-4 w-4" />}
          sublabel={`${attendedCount} of ${attendanceRows.length || 0} checked in`}
        />
      </div>

      {/* Personal Weekly Calendar + Participation Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#F2F0D9]">Personal Weekly Calendar</h2>
              <p className="text-xs text-[#A6B49D]">Confirmed shifts mapped across Monday–Sunday</p>
            </div>
            <Badge tone="info">{confirmed.length} Active</Badge>
          </div>
          {isLoading ? (
            <LoadingSkeleton rows={2} />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              {weeklyGrid.map(({ day, items }) => (
                <div
                  key={day}
                  className={`rounded-xl border p-2.5 min-h-[108px] flex flex-col ${
                    items.length > 0
                      ? "border-[#C9F45A]/35 bg-[#183522]"
                      : "border-[rgba(201,244,90,0.12)] bg-[#09180F]/70"
                  }`}
                >
                  <div className="font-mono-code text-[10px] uppercase text-[#C9F45A] pb-1.5 border-b border-[rgba(201,244,90,0.12)]">
                    {day}
                  </div>
                  <div className="mt-2 space-y-1.5 flex-1">
                    {items.length === 0 ? (
                      <span className="text-[10px] text-[#A6B49D]/60">Open</span>
                    ) : (
                      items.map((item) => (
                        <div key={item.id} className="rounded-lg bg-[#09180F] p-1.5 text-[10px] border border-[rgba(201,244,90,0.2)]">
                          <div className="font-mono-code text-[#C9F45A] truncate">{item.shift_code}</div>
                          <div className="text-[#F2F0D9] truncate">{item.shift_title}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <ChartPanel
          title="Participation by Event"
          subtitle="Confirmed shift distribution across active events"
          className="lg:col-span-5"
          isLoading={isLoading}
          isEmpty={statusChartBars.length === 0}
          emptyTitle="No confirmed shifts yet"
          emptyDescription="Sign up for a shift to see your event participation breakdown."
        >
          <InteractiveBarChart data={statusChartBars} />
        </ChartPanel>
      </div>

      {/* Smart Recommendations + Announcements & Notifications */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#C9F45A]" />
              <h2 className="text-sm font-semibold text-[#F2F0D9]">Smart Shift Recommendations</h2>
            </div>
            <span className="font-mono-code text-[10px] text-[#A6B49D]">Conflict-Free Matches</span>
          </div>
          {recommendations.length === 0 ? (
            <EmptyState title="All caught up" description="No additional non-overlapping open shifts available right now." />
          ) : (
            <div className="space-y-2.5">
              {recommendations.map((sh) => (
                <div
                  key={sh.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[rgba(201,244,90,0.14)] bg-[#09180F] p-3.5"
                >
                  <div className="min-w-0">
                    <div className="font-mono-code text-[11px] text-[#C9F45A]">
                      {sh.shift_code} • {sh.zone_name}
                    </div>
                    <div className="text-sm font-semibold text-[#F2F0D9] truncate">{sh.title}</div>
                    <div className="text-xs text-[#A6B49D]">
                      {sh.event_title} • {new Date(sh.start_at).toLocaleString()}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    disabled={quickSignupMutation.isPending}
                    onClick={() => quickSignupMutation.mutate(sh.id)}
                  >
                    Quick Sign Up
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#C9F45A]" />
              <h2 className="text-sm font-semibold text-[#F2F0D9]">Recent Announcements & Alerts</h2>
            </div>
          </div>

          {announcements.length > 0 && (
            <ActivityTimeline
              items={announcements.map((a) => ({
                id: a.id,
                title: `${a.title} (${a.priority})`,
                subtitle: `${a.event_title} — ${a.body}`,
                timestamp: new Date(a.created_at).toLocaleDateString(),
                tone: a.priority === "URGENT" ? "warning" : "live",
              }))}
            />
          )}

          {notifications.length === 0 && announcements.length === 0 ? (
            <EmptyState title="No recent alerts" description="Schedule changes and announcements will appear here." />
          ) : (
            <div className="space-y-2 pt-2 border-t border-[rgba(201,244,90,0.12)]">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
                    n.is_read
                      ? "border-[rgba(201,244,90,0.1)] bg-[#09180F]/60 opacity-75"
                      : "border-[#C9F45A]/30 bg-[#183522]"
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-[#F2F0D9]">{n.title}</div>
                    <div className="text-xs text-[#C1CBB9] mt-0.5">{n.message}</div>
                  </div>
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markReadMutation.mutate(n.id)}
                      className="shrink-0 rounded-lg bg-[#09180F] px-2.5 py-1 text-[11px] font-semibold text-[#C9F45A] hover:text-[#F2F0D9]"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function VolunteerExplorePage() {
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["volunteer-shifts", search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<ShiftItem>>("/shifts/", {
          params: { search: search || undefined, available_only: true },
        })
      ).data,
  });

  const signupMutation = useMutation({
    mutationFn: async (shiftId: string) =>
      (
        await api.post(
          "/signups/",
          { shift: shiftId },
          { headers: { "Idempotency-Key": `signup-${shiftId}-${Date.now()}` } }
        )
      ).data,
    onSuccess: () => {
      toast.success("Shift registration confirmed.");
      queryClient.invalidateQueries({ queryKey: ["volunteer-shifts"] });
      queryClient.invalidateQueries({ queryKey: ["my-signups"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const shifts = data?.results ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Explore Opportunities</h1>
        <p className="text-sm text-[#C1CBB9]">Published shifts with open vacancies and real-time capacity.</p>
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search shifts, events, zones..."
      />

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : shifts.length === 0 ? (
        <EmptyState title="No open shifts" description="No published shifts match your filter." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shifts.map((sh) => (
            <div
              key={sh.id}
              className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code text-xs text-[#C9F45A]">{sh.shift_code}</span>
                  <StatusBadge status={sh.status} />
                </div>
                <h3 className="font-display text-xl font-bold uppercase text-[#F2F0D9]">{sh.title}</h3>
                <div className="text-xs text-[#C1CBB9]">
                  {sh.event_title} • {sh.zone_name}
                </div>
                <div className="text-xs text-[#A6B49D]">{new Date(sh.start_at).toLocaleString()}</div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[rgba(201,244,90,0.12)]">
                <CapacityIndicator confirmed={sh.confirmed_count} capacity={sh.capacity} isOverCapacity={sh.is_over_capacity} />
                <Button
                  size="sm"
                  className="w-full"
                  disabled={signupMutation.isPending || sh.vacancies === 0}
                  onClick={() => signupMutation.mutate(sh.id)}
                >
                  {sh.vacancies === 0 ? "Shift Full" : "Confirm Sign Up"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function VolunteerRegistrationsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [withdrawTarget, setWithdrawTarget] = useState<SignupItem | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["my-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });

  const { data: waitlistData } = useQuery({
    queryKey: ["my-waitlist"],
    queryFn: async () => (await api.get<WaitlistItem[]>("/signups/waitlist/")).data,
  });

  const withdrawMutation = useMutation({
    mutationFn: async (id: string) => (await api.post(`/signups/${id}/withdraw/`)).data,
    onSuccess: () => {
      toast.success("Withdrawn from shift.");
      setWithdrawTarget(null);
      queryClient.invalidateQueries({ queryKey: ["my-signups"] });
      queryClient.invalidateQueries({ queryKey: ["volunteer-shifts"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const cancelWaitlistMutation = useMutation({
    mutationFn: async (id: string) => (await api.post(`/signups/waitlist/${id}/cancel/`)).data,
    onSuccess: () => {
      toast.success("Removed from waitlist.");
      queryClient.invalidateQueries({ queryKey: ["my-waitlist"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const signups = useMemo(() => {
    return (data?.results ?? []).filter((s) => {
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (search && !`${s.signup_code} ${s.shift_title} ${s.event_title}`.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [data, statusFilter, search]);

  const waitlist = Array.isArray(waitlistData) ? waitlistData : [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">My Signups</h1>

      <SearchFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search my signups...">
        <select
          aria-label="Filter by signup status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]"
        >
          <option value="ALL">All Statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
      </SearchFilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : signups.length === 0 ? (
        <EmptyState title="No registrations found" description="Sign up for a shift in Explore Events or Live Schedule." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Shift & Event</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
              {signups.map((s) => (
                <tr key={s.id} className="hover:bg-[#183522]/40">
                  <td className="px-4 py-3 font-mono-code text-xs text-[#C9F45A]">{s.signup_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#F2F0D9]">{s.shift_title}</div>
                    <div className="text-xs text-[#A6B49D]">{s.event_title} • {s.zone_name}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#C1CBB9]">
                    {s.shift_start_at ? new Date(s.shift_start_at).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s.status === "CONFIRMED" && (
                      <Button variant="danger" size="sm" onClick={() => setWithdrawTarget(s)}>
                        Withdraw
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {waitlist.length > 0 && (
        <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F2F0D9]">Active Waitlist Entries</h2>
          <div className="space-y-2">
            {waitlist.map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#09180F] p-3 text-xs">
                <div>
                  <span className="font-mono-code text-[#C9F45A] mr-2">{w.shift_code}</span>
                  <span className="font-medium text-[#F2F0D9]">{w.shift_title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={w.status} />
                  {w.status === "WAITING" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={cancelWaitlistMutation.isPending}
                      onClick={() => cancelWaitlistMutation.mutate(w.id)}
                    >
                      Leave
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={!!withdrawTarget}
        onClose={() => setWithdrawTarget(null)}
        onConfirm={() => withdrawTarget && withdrawMutation.mutate(withdrawTarget.id)}
        title="Confirm Shift Withdrawal"
        message={`Are you sure you want to withdraw from ${withdrawTarget?.shift_code} (${withdrawTarget?.shift_title})? Your slot will be released immediately.`}
        confirmLabel="Withdraw Shift"
        danger
        isPending={withdrawMutation.isPending}
      />
    </div>
  );
}

export function VolunteerSchedulePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">My Schedule</h1>
        <p className="text-sm text-[#C1CBB9]">Interactive calendar with live conflict detection and capacity updates.</p>
      </div>
      <LiveShiftPlanner mode="app" />
    </div>
  );
}

export function VolunteerAttendancePage() {
  const [qrModal, setQrModal] = useState<{ code: string; qr_token: string; shift: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["my-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });

  const rows = data?.results ?? [];

  const statusSegments = useMemo(() => {
    const counts = { COMPLETED: 0, CHECKED_IN: 0, EXPECTED: 0, NO_SHOW: 0 };
    for (const r of rows) {
      counts[r.status] = (counts[r.status] ?? 0) + 1;
    }
    return [
      { label: "Completed", value: counts.COMPLETED, color: "#C9F45A" },
      { label: "Checked In", value: counts.CHECKED_IN, color: "#B6DC51" },
      { label: "Expected", value: counts.EXPECTED, color: "#A6B49D" },
      { label: "No Show", value: counts.NO_SHOW, color: "#EF4444" },
    ];
  }, [rows]);

  const openQr = async (att: AttendanceItem) => {
    try {
      const res = await api.get<{ attendance_code: string; qr_token: string }>(`/attendance/${att.id}/qr/`);
      setQrModal({
        code: res.data.attendance_code,
        qr_token: res.data.qr_token,
        shift: `${att.shift_code} — ${att.shift_title}`,
      });
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (isLoading) return <LoadingSkeleton rows={3} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">My Attendance</h1>

      {rows.length > 0 && (
        <ChartPanel title="Attendance Status Breakdown" subtitle="Verified check-in & completion history">
          <InteractiveDonutChart segments={statusSegments} centerLabel="Records" centerValue={rows.length} />
        </ChartPanel>
      )}

      {rows.length === 0 ? (
        <EmptyState title="No attendance records" description="Attendance records are created when you confirm a shift." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Shift & Zone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Check-In</th>
                <th className="px-4 py-3 text-right">QR Pass</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
              {rows.map((a) => (
                <tr key={a.id} className="hover:bg-[#183522]/40">
                  <td className="px-4 py-3 font-mono-code text-xs text-[#C9F45A]">{a.attendance_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#F2F0D9]">{a.shift_title}</div>
                    <div className="text-xs text-[#A6B49D]">{a.shift_code} • {a.zone_name}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-[#C1CBB9]">
                    {a.checked_in_at ? new Date(a.checked_in_at).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => openQr(a)}>
                      <QrCode className="h-3.5 w-3.5" /> View QR
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!qrModal} onClose={() => setQrModal(null)} title="Volunteer Check-In Pass">
        {qrModal && (
          <div className="space-y-4 text-center">
            <div className="text-xs text-[#C1CBB9]">{qrModal.shift}</div>
            <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-2xl border-2 border-[#C9F45A] bg-[#09180F] p-4">
              <QrCode className="h-24 w-24 text-[#C9F45A]" />
            </div>
            <div className="rounded-xl bg-[#09180F] p-3 border border-[rgba(201,244,90,0.18)]">
              <div className="text-[10px] uppercase text-[#A6B49D]">Check-In Token ({qrModal.code})</div>
              <div className="mt-1 font-mono-code text-xs text-[#C9F45A] break-all">{qrModal.qr_token}</div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function VolunteerAnnouncementsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => (await api.get<PaginatedResponse<AnnouncementItem>>("/announcements/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  const items = data?.results ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Announcements</h1>
      {items.length === 0 ? (
        <EmptyState title="No announcements" description="Event and zone announcements will appear here." />
      ) : (
        <div className="space-y-3">
          {items.map((ann) => (
            <div key={ann.id} className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-code text-xs text-[#C9F45A]">
                  {ann.announcement_code} • {ann.event_title}
                </span>
                <StatusBadge status={ann.priority} />
              </div>
              <h3 className="mt-2 font-semibold text-[#F2F0D9]">{ann.title}</h3>
              <p className="mt-1 text-sm text-[#C1CBB9]">{ann.body}</p>
              <div className="mt-2 text-[11px] text-[#A6B49D]">
                By {ann.author_name} • {new Date(ann.created_at).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function VolunteerProfilePage() {
  const { user, refreshUser } = useAuth();
  const { data: profile, isLoading } = useQuery({
    queryKey: ["volunteer-me"],
    queryFn: async () => (await api.get<VolunteerProfile>("/volunteers/me/")).data,
  });

  const [skills, setSkills] = useState("");
  const [availability, setAvailability] = useState("");
  const [initialized, setInitialized] = useState(false);

  if (profile && !initialized) {
    setSkills(profile.skills_summary);
    setAvailability(profile.availability_notes);
    setInitialized(true);
  }

  const updateMutation = useMutation({
    mutationFn: async () =>
      (await api.patch("/volunteers/me/", { skills_summary: skills, availability_notes: availability })).data,
    onSuccess: () => {
      toast.success("Volunteer profile updated.");
      refreshUser();
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  if (isLoading) return <LoadingSkeleton rows={2} />;

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Volunteer Profile</h1>
      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[rgba(201,244,90,0.12)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#183522] text-[#C9F45A]">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold text-[#F2F0D9]">{user?.full_name}</div>
              <div className="text-xs text-[#A6B49D]">{user?.email}</div>
            </div>
          </div>
          <Badge tone="live">{profile?.volunteer_code}</Badge>
        </div>

        <div>
          <label htmlFor="skills-input" className="block text-xs font-semibold uppercase tracking-wider text-[#C1CBB9]">
            Skills Summary
          </label>
          <input
            id="skills-input"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2.5 text-sm text-[#F2F0D9] focus:border-[#C9F45A] focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="availability-input" className="block text-xs font-semibold uppercase tracking-wider text-[#C1CBB9]">
            Availability Notes
          </label>
          <input
            id="availability-input"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2.5 text-sm text-[#F2F0D9] focus:border-[#C9F45A] focus:outline-none"
          />
        </div>
        <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
          {updateMutation.isPending ? "Saving..." : "Save Profile"}
        </Button>
      </div>
    </div>
  );
}
