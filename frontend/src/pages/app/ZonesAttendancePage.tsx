import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, MapPin, QrCode, Users } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { CapacityIndicator, LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { AttendanceItem, PaginatedResponse, ZoneItem } from "@/types/domain";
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

const ATTENDANCE_LABELS: Record<AttendanceItem["status"], { label: string; tone: "live" | "info" | "warning" | "neutral" }> = {
  CHECKED_IN: { label: "Checked In", tone: "live" },
  COMPLETED: { label: "Completed", tone: "info" },
  EXPECTED: { label: "Expected", tone: "neutral" },
  NO_SHOW: { label: "Absent", tone: "warning" },
};

export function ZonesAttendancePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canMarkAttendance = user?.role !== "VOLUNTEER";

  const [selectedZoneName, setSelectedZoneName] = useState<string>("");
  const [shiftFilter, setShiftFilter] = useState<string>("");
  const [passCodeInput, setPassCodeInput] = useState("");
  const [qrModal, setQrModal] = useState<{ shift: string; token: string } | null>(null);

  const { data: mapData, isLoading: mapLoading } = useQuery({
    queryKey: ["app-zones-map"],
    queryFn: async () => (await api.get<{ zones: ZoneMapRow[] }>("/zones/map/")).data,
    enabled: canMarkAttendance,
  });

  const { data: zonesData, isLoading: zonesLoading } = useQuery({
    queryKey: ["app-zones-list"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/")).data,
  });

  const { data: attendanceData, isLoading: attLoading } = useQuery({
    queryKey: ["app-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });

  const markAttendance = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AttendanceItem["status"] }) =>
      (await api.patch(`/attendance/${id}/`, { status })).data,
    onSuccess: () => {
      toast.success("Attendance updated.");
      queryClient.invalidateQueries({ queryKey: ["app-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["app-zones-map"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const scanPass = useMutation({
    mutationFn: async (qr_token: string) => (await api.post("/attendance/qr-scan/", { qr_token })).data,
    onSuccess: () => {
      toast.success("Volunteer checked in.");
      setPassCodeInput("");
      queryClient.invalidateQueries({ queryKey: ["app-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["app-zones-map"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const openQrPass = async (att: AttendanceItem) => {
    try {
      const res = await api.get<{ qr_token: string }>(`/attendance/${att.id}/qr/`);
      setQrModal({ shift: `${att.shift_title} • ${att.zone_name}`, token: res.data.qr_token });
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const zoneMapRows = mapData?.zones ?? [];
  const zones = zonesData?.results ?? [];
  const allAttendance = attendanceData?.results ?? [];

  const shiftOptions = useMemo(
    () => Array.from(new Set(allAttendance.map((a) => a.shift_title))),
    [allAttendance]
  );

  const filteredAttendance = useMemo(() => {
    return allAttendance.filter((a) => {
      if (selectedZoneName && a.zone_name !== selectedZoneName) return false;
      if (shiftFilter && a.shift_title !== shiftFilter) return false;
      return true;
    });
  }, [allAttendance, selectedZoneName, shiftFilter]);

  if ((canMarkAttendance && mapLoading) || zonesLoading || attLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F7F2]">Zones & Attendance</h1>
          <p className="mt-1 text-sm text-[#9BA99E]">
            Explore event zones, team coverage, and live check-in status.
          </p>
        </div>
        {selectedZoneName && (
          <Button variant="outline" size="sm" onClick={() => setSelectedZoneName("")}>
            Show All Zones
          </Button>
        )}
      </div>

      {/* Nexus-Inspired Spatial Zone Board */}
      <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#F4F7F2]">
            <MapPin className="h-4 w-4 text-[#BEF264]" />
            <span>Event Zone Map</span>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[#9BA99E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#34D399]" /> Staffed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#BEF264]" /> Open Places
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FBBF24]" /> Needs Support
            </span>
          </div>
        </div>

        {(canMarkAttendance ? zoneMapRows : zones).length === 0 ? (
          <EmptyState title="No zones configured" description="Zones will appear once an event is scheduled." />
        ) : canMarkAttendance ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {zoneMapRows.map((zm) => {
              const isSelected = selectedZoneName === zm.name;
              const statusTone = zm.staffing_pct >= 80 ? "live" : zm.staffing_pct < 35 ? "warning" : "info";
              const statusText = zm.staffing_pct >= 80 ? "Staffed" : zm.staffing_pct < 35 ? "Needs Support" : "Open Places";
              return (
                <button
                  key={zm.id}
                  type="button"
                  onClick={() => setSelectedZoneName(isSelected ? "" : zm.name)}
                  className={`text-left rounded-2xl border p-4 space-y-3 transition-colors ${
                    isSelected
                      ? "border-[#BEF264] bg-[#14261c]"
                      : "border-[rgba(244,247,242,0.08)] bg-[#070E0A] hover:border-[rgba(190,242,100,0.3)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#F4F7F2] truncate">{zm.name}</span>
                    <Badge tone={statusTone}>{statusText}</Badge>
                  </div>
                  <div className="text-xs text-[#9BA99E] truncate">{zm.event_title}</div>
                  <CapacityIndicator confirmed={zm.confirmed_count} capacity={Math.max(1, zm.capacity)} />
                  <div className="flex items-center justify-between text-[11px] text-[#9BA99E]">
                    <span>{zm.checked_in_count} checked in</span>
                    <span>{zm.staffing_pct}% filled</span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {zones.map((z) => {
              const isSelected = selectedZoneName === z.name;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedZoneName(isSelected ? "" : z.name)}
                  className={`text-left rounded-2xl border p-4 space-y-2 transition-colors ${
                    isSelected
                      ? "border-[#BEF264] bg-[#14261c]"
                      : "border-[rgba(244,247,242,0.08)] bg-[#070E0A] hover:border-[rgba(190,242,100,0.3)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#F4F7F2] truncate">{z.name}</span>
                    <Badge tone="info">Active</Badge>
                  </div>
                  <div className="text-xs text-[#9BA99E] truncate">{z.event_title}</div>
                  <div className="text-xs text-[#9BA99E] flex items-center gap-1.5 pt-1">
                    <Users className="h-3.5 w-3.5 text-[#BEF264]" />
                    Lead: {z.zone_lead_name || "Assigned on site"}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Check-In Pass Bar (Zone Leads / Organizers / Admins) */}
      {canMarkAttendance && (
        <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F7F2] shrink-0">
            <QrCode className="h-4 w-4 text-[#BEF264]" />
            <span>Quick Check-In</span>
          </div>
          <input
            value={passCodeInput}
            onChange={(e) => setPassCodeInput(e.target.value)}
            placeholder="Enter volunteer check-in pass code..."
            className="flex-1 rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3.5 py-2 text-sm text-[#F4F7F2]"
          />
          <Button
            size="sm"
            disabled={!passCodeInput.trim() || scanPass.isPending}
            onClick={() => scanPass.mutate(passCodeInput.trim())}
          >
            Check In Volunteer
          </Button>
        </div>
      )}

      {/* Attendance Section */}
      <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            <h2 className="text-base font-bold text-[#F4F7F2]">
              Attendance {selectedZoneName ? `• ${selectedZoneName}` : ""}
            </h2>
          </div>
          <select
            aria-label="Filter attendance by shift"
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-1.5 text-xs text-[#F4F7F2]"
          >
            <option value="">All Shifts</option>
            {shiftOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {filteredAttendance.length === 0 ? (
          <EmptyState
            title="No attendance records"
            description="Attendance entries appear once volunteers book a shift."
          />
        ) : (
          <div className="space-y-2.5">
            {filteredAttendance.map((a) => {
              const info = ATTENDANCE_LABELS[a.status];
              return (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] p-4"
                >
                  <div>
                    <div className="font-semibold text-sm text-[#F4F7F2]">{a.volunteer_name}</div>
                    <div className="text-xs text-[#9BA99E]">
                      {a.shift_title} • {a.zone_name}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={info.tone}>{info.label}</Badge>
                    {canMarkAttendance ? (
                      <>
                        <Button size="sm" onClick={() => markAttendance.mutate({ id: a.id, status: "CHECKED_IN" })}>
                          Check In
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => markAttendance.mutate({ id: a.id, status: "COMPLETED" })}
                        >
                          Complete
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => markAttendance.mutate({ id: a.id, status: "NO_SHOW" })}
                        >
                          Absent
                        </Button>
                      </>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => openQrPass(a)}>
                        <QrCode className="h-3.5 w-3.5" /> Check-In Pass
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={!!qrModal} onClose={() => setQrModal(null)} title="My Check-In Pass">
        {qrModal && (
          <div className="space-y-4 text-center">
            <div className="text-xs text-[#9BA99E]">{qrModal.shift}</div>
            <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-2xl border border-[rgba(190,242,100,0.35)] bg-[#070E0A] p-4">
              <QrCode className="h-24 w-24 text-[#BEF264]" />
            </div>
            <div className="rounded-xl bg-[#070E0A] p-3 border border-[rgba(244,247,242,0.08)]">
              <div className="text-[11px] text-[#9BA99E]">Share this code with your Zone Lead on arrival</div>
              <div className="mt-1 font-mono-code text-xs text-[#BEF264] break-all">{qrModal.token}</div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
