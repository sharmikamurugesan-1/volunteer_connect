import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, MapPin, QrCode, Radio, Users, XCircle } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { LiveShiftPlanner } from "@/components/LiveShiftPlanner";
import { Button } from "@/components/ui/Primitives";
import { ChartPanel, InteractiveDonutChart } from "@/components/ui/Charts";
import {
  ActivityTimeline,
  CapacityIndicator,
  LoadingSkeleton,
  MetricWidget,
  SearchFilterBar,
  StatusBadge,
} from "@/components/ui/DataWidgets";
import type { AnnouncementItem, AttendanceItem, PaginatedResponse, SignupItem, ZoneItem } from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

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

export function ZoneLeadDashboard() {
  const { data: zonesData, isLoading } = useQuery({
    queryKey: ["zonelead-zones"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/")).data,
  });
  const { data: attData } = useQuery({
    queryKey: ["zone-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });
  const { data: mapData } = useQuery({
    queryKey: ["zone-map"],
    queryFn: async () => (await api.get<{ zones: ZoneMapRow[] }>("/zones/map/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const zones = zonesData?.results ?? [];
  const attendance = attData?.results ?? [];
  const zoneMapRows = mapData?.zones ?? [];

  const presentCount = attendance.filter((a) => a.status === "CHECKED_IN" || a.status === "COMPLETED").length;
  const pendingCount = attendance.filter((a) => a.status === "EXPECTED").length;
  const absentCount = attendance.filter((a) => a.status === "NO_SHOW").length;

  const attSegments = [
    { label: "Present / Completed", value: presentCount, color: "#C9F45A" },
    { label: "Pending Check-In", value: pendingCount, color: "#A6B49D" },
    { label: "Absent / No Show", value: absentCount, color: "#EF4444" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <div className="font-mono-code text-[11px] uppercase tracking-widest text-[#C9F45A]">
          ZONE LEAD OPERATIONS
        </div>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#F2F0D9]">
          Zone Overview
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricWidget label="Assigned Zones" value={zones.length} icon={<MapPin className="h-4 w-4" />} />
        <MetricWidget label="Present Volunteers" value={presentCount} icon={<CheckCircle2 className="h-4 w-4" />} />
        <MetricWidget label="Pending Check-In" value={pendingCount} accent="ivory" icon={<Users className="h-4 w-4" />} />
        <MetricWidget label="Absent / No-Show" value={absentCount} accent="amber" icon={<XCircle className="h-4 w-4" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <ChartPanel
          title="Zone Attendance Status"
          subtitle="Real-time check-in distribution across assigned zones"
          className="lg:col-span-5"
          isEmpty={attendance.length === 0}
          emptyTitle="No attendance records"
          emptyDescription="Records appear as volunteers register for zone shifts."
        >
          <InteractiveDonutChart segments={attSegments} centerLabel="Roster" centerValue={attendance.length} />
        </ChartPanel>

        <div className="lg:col-span-7 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#F2F0D9]">Zone Staffing & Check-In Telemetry</h2>
          {zoneMapRows.length === 0 ? (
            <EmptyState title="No zones mapped" description="An Organizer must assign you to a zone." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {zoneMapRows.map((zm) => (
                <div key={zm.id} className="rounded-xl border border-[rgba(201,244,90,0.14)] bg-[#09180F] p-4 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="font-mono-code text-[#C9F45A]">{zm.zone_code} • {zm.name}</span>
                    <span className="font-mono-code text-[#F2F0D9]">{zm.staffing_pct}%</span>
                  </div>
                  <CapacityIndicator confirmed={zm.confirmed_count} capacity={Math.max(1, zm.capacity)} />
                  <div className="text-[11px] text-[#A6B49D]">
                    {zm.checked_in_count} checked in • {zm.event_title}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#F2F0D9]">Recent Zone Check-In Updates</h2>
        <ActivityTimeline
          items={attendance.slice(0, 6).map((a) => ({
            id: a.id,
            title: `${a.volunteer_name} — ${a.status}`,
            subtitle: `${a.shift_code} • ${a.zone_name}`,
            timestamp: a.checked_in_at ? new Date(a.checked_in_at).toLocaleTimeString() : "Pending",
            tone: a.status === "NO_SHOW" ? "warning" : "live",
          }))}
        />
      </div>
    </div>
  );
}

export function ZoneMyZonePage() {
  const { data: zonesData, isLoading } = useQuery({
    queryKey: ["zonelead-zones"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/")).data,
  });
  const { data: mapData } = useQuery({
    queryKey: ["zone-map"],
    queryFn: async () => (await api.get<{ zones: ZoneMapRow[] }>("/zones/map/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  const zones = zonesData?.results ?? [];
  const mapById = new Map((mapData?.zones ?? []).map((m) => [m.id, m]));

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">My Assigned Zones</h1>
      {zones.length === 0 ? (
        <EmptyState title="No zones assigned" description="An Organizer must assign you to a zone." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {zones.map((z) => {
            const telemetry = mapById.get(z.id);
            return (
              <div key={z.id} className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-code text-xs text-[#C9F45A]">{z.zone_code} • {z.event_code}</span>
                  <StatusBadge status="ACTIVE" />
                </div>
                <h2 className="font-display text-2xl font-bold uppercase text-[#F2F0D9]">{z.name}</h2>
                <div className="text-xs text-[#C1CBB9]">{z.event_title}</div>
                <p className="text-sm text-[#A6B49D]">{z.description || "Operational zone under your supervision."}</p>
                {telemetry && (
                  <div className="pt-3 border-t border-[rgba(201,244,90,0.12)]">
                    <CapacityIndicator confirmed={telemetry.confirmed_count} capacity={Math.max(1, telemetry.capacity)} />
                    <div className="mt-1.5 text-xs text-[#C1CBB9]">
                      {telemetry.checked_in_count} volunteers checked in
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ZoneAssignedShiftsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Assigned Shifts</h1>
        <p className="text-sm text-[#C1CBB9]">Interactive shift schedule for your assigned zones.</p>
      </div>
      <LiveShiftPlanner mode="app" />
    </div>
  );
}

export function ZoneRosterPage() {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["zone-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const signups = (data?.results ?? []).filter(
    (s) => !search || `${s.volunteer_name} ${s.volunteer_code} ${s.shift_title}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Shift Roster</h1>
        <p className="text-sm text-[#C1CBB9]">Upcoming shifts, volunteer assignments, and live capacity in your zone.</p>
      </div>
      <LiveShiftPlanner mode="app" />
      <SearchFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search zone volunteers or shifts..." />
      {signups.length === 0 ? (
        <EmptyState title="No volunteers in zone" description="Confirmed volunteers in your zones will appear here." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Volunteer</th>
                <th className="px-4 py-3">Shift & Zone</th>
                <th className="px-4 py-3">Timing</th>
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
                    <div className="text-xs text-[#A6B49D]">{s.shift_code} • {s.zone_name}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#C1CBB9]">
                    {s.shift_start_at ? new Date(s.shift_start_at).toLocaleString() : "—"}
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

export function ZoneAttendancePage() {
  const queryClient = useQueryClient();
  const [qrToken, setQrToken] = useState("");
  const [shiftFilter, setShiftFilter] = useState("");
  const { data: attData, isLoading } = useQuery({
    queryKey: ["zone-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });

  const markAttendance = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      (await api.patch(`/attendance/${id}/`, { status })).data,
    onSuccess: () => {
      toast.success("Attendance updated.");
      queryClient.invalidateQueries({ queryKey: ["zone-attendance"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const qrScanMutation = useMutation({
    mutationFn: async (token: string) => (await api.post("/attendance/qr-scan/", { qr_token: token })).data,
    onSuccess: () => {
      toast.success("Volunteer checked in via QR token.");
      setQrToken("");
      queryClient.invalidateQueries({ queryKey: ["zone-attendance"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const allAttendance = attData?.results ?? [];
  const shiftCodes = Array.from(new Set(allAttendance.map((a) => a.shift_code)));
  const attendance = allAttendance.filter((a) => !shiftFilter || a.shift_code === shiftFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Attendance Management</h1>
        <select
          aria-label="Filter attendance by shift"
          value={shiftFilter}
          onChange={(e) => setShiftFilter(e.target.value)}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#102719] px-3 py-1.5 text-xs text-[#F2F0D9]"
        >
          <option value="">All Assigned Shifts</option>
          {shiftCodes.map((sc) => (
            <option key={sc} value={sc}>{sc}</option>
          ))}
        </select>
      </div>

      {/* QR Token Check-In */}
      <div className="rounded-2xl border border-[rgba(201,244,90,0.18)] bg-[#102719] p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F2F0D9]">
          <QrCode className="h-4 w-4 text-[#C9F45A]" />
          <span>QR Token Check-In</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            value={qrToken}
            onChange={(e) => setQrToken(e.target.value)}
            placeholder="Paste volunteer QR token UUID..."
            className="flex-1 rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2 text-sm text-[#F2F0D9] font-mono-code"
          />
          <Button
            onClick={() => qrScanMutation.mutate(qrToken.trim())}
            disabled={!qrToken.trim() || qrScanMutation.isPending}
          >
            {qrScanMutation.isPending ? "Verifying..." : "Scan & Check In"}
          </Button>
        </div>
      </div>

      {attendance.length === 0 ? (
        <EmptyState title="No attendance records" description="Volunteers confirmed in your zones will appear here." />
      ) : (
        <div className="space-y-2.5">
          {attendance.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-4">
              <div>
                <div className="font-mono-code text-xs text-[#C9F45A]">{a.attendance_code} • {a.shift_code}</div>
                <div className="text-sm font-medium text-[#F2F0D9]">{a.volunteer_name}</div>
                <div className="text-xs text-[#A6B49D]">{a.shift_title} ({a.zone_name})</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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

export function ZoneAnnouncementsPage() {
  const queryClient = useQueryClient();
  const { data: zonesData } = useQuery({
    queryKey: ["zonelead-zones"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/")).data,
  });
  const { data: annData, isLoading } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => (await api.get<PaginatedResponse<AnnouncementItem>>("/announcements/")).data,
  });

  const [annZoneId, setAnnZoneId] = useState("");
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const postAnnouncement = useMutation({
    mutationFn: async () => {
      const targetZone = (zonesData?.results ?? []).find((z) => z.id === annZoneId);
      if (!targetZone) throw new Error("Select an assigned zone.");
      return (
        await api.post("/announcements/", {
          event: targetZone.event,
          zone: targetZone.id,
          title: annTitle,
          body: annBody,
          priority: "INFO",
        })
      ).data;
    },
    onSuccess: () => {
      toast.success("Zone announcement broadcast.");
      setAnnTitle("");
      setAnnBody("");
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const zones = zonesData?.results ?? [];
  const items = annData?.results ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Zone Announcements</h1>
      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <select value={annZoneId} onChange={(e) => setAnnZoneId(e.target.value)} className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]">
            <option value="">Select Assigned Zone</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>{z.zone_code} — {z.name}</option>
            ))}
          </select>
          <input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Announcement title" className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
          <Button onClick={() => postAnnouncement.mutate()} disabled={!annZoneId || !annTitle || !annBody || postAnnouncement.isPending}>
            Broadcast
          </Button>
        </div>
        <textarea value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="Message to zone volunteers..." rows={2} className="w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]" />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : items.length === 0 ? (
        <EmptyState title="No announcements" description="Broadcasted zone updates will appear here." />
      ) : (
        <div className="space-y-2.5">
          {items.map((a) => (
            <div key={a.id} className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-4">
              <div className="flex justify-between text-xs">
                <span className="font-mono-code text-[#C9F45A]">{a.announcement_code} • {a.zone_name ?? a.event_title}</span>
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

export function ZoneLiveUpdatesPage() {
  const { data: attData, isLoading } = useQuery({
    queryKey: ["zone-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  const rows = (attData?.results ?? []).slice(0, 12);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Live Zone Updates</h1>
          <p className="text-sm text-[#C1CBB9]">Real-time attendance & shift stream powered by Django Channels + Redis.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9F45A]/30 bg-[#183522] px-3 py-1 font-mono-code text-xs text-[#C9F45A]">
          <Radio className="h-3.5 w-3.5" /> WebSocket Synced
        </span>
      </div>
      {rows.length === 0 ? (
        <EmptyState title="No live updates yet" description="Zone check-ins and shift changes will stream here." />
      ) : (
        <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5">
          <ActivityTimeline
            items={rows.map((a) => ({
              id: a.id,
              title: `${a.volunteer_name} • ${a.shift_code}`,
              subtitle: `${a.shift_title} (${a.zone_name}) — ${a.status}`,
              timestamp: a.checked_in_at ? new Date(a.checked_in_at).toLocaleTimeString() : "Awaiting",
              tone: a.status === "NO_SHOW" ? "warning" : "live",
            }))}
          />
        </div>
      )}
    </div>
  );
}
