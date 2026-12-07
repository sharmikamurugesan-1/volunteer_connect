import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { AttendanceItem, PaginatedResponse } from "@/types/domain";

export function AttendancePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canMark = user?.role !== "VOLUNTEER";

  const [zoneFilter, setZoneFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [passCode, setPassCode] = useState("");
  const [qrModal, setQrModal] = useState<{ shift: string; token: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["app-attendance"],
    queryFn: async () => (await api.get<PaginatedResponse<AttendanceItem>>("/attendance/")).data,
  });

  const markMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AttendanceItem["status"] }) =>
      api.patch(`/attendance/${id}/`, { status }),
    onSuccess: () => {
      toast.success("Attendance updated.");
      qc.invalidateQueries({ queryKey: ["app-attendance"] });
      qc.invalidateQueries({ queryKey: ["app-command-center"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to update attendance.")),
  });

  const qrScanMutation = useMutation({
    mutationFn: async (token: string) =>
      (await api.post("/attendance/qr-scan/", { token })).data,
    onSuccess: (res) => {
      toast.success(
        `${res.volunteer_name || "Volunteer"} checked in (${res.shift_code || ""}).`
      );
      setPassCode("");
      qc.invalidateQueries({ queryKey: ["app-attendance"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Invalid QR pass.")),
  });

  const records = data?.results ?? [];
  const zoneNames = useMemo(
    () => Array.from(new Set(records.map((r) => r.zone_name).filter(Boolean))),
    [records]
  );

  const filtered = useMemo(
    () =>
      records.filter(
        (r) =>
          (zoneFilter === "ALL" || r.zone_name === zoneFilter) &&
          (statusFilter === "ALL" || r.status === statusFilter)
      ),
    [records, zoneFilter, statusFilter]
  );

  const presentCount = records.filter(
    (r) => r.status === "CHECKED_IN" || r.status === "COMPLETED"
  ).length;
  const absentCount = records.filter((r) => r.status === "NO_SHOW").length;
  const expectedCount = records.filter((r) => r.status === "EXPECTED").length;

  if (isLoading) return <LoadingSkeleton rows={6} />;

  return (
    <div>
      <div className="mb-5">
        <div className="vc-eyebrow">PLATFORM GOVERNANCE</div>
        <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
          Attendance Management
        </h1>
        <p className="text-[12px] text-[#91a99f] m-0">
          Track volunteer check-ins and shift participation.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Assigned</span>
            <span className="vc-kpi-icon">♙</span>
          </div>
          <div className="vc-kpi-value">{data?.count ?? records.length}</div>
          <div className="vc-kpi-note">Volunteers on shifts</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Present</span>
            <span className="vc-kpi-icon">✓</span>
          </div>
          <div className="vc-kpi-value">{presentCount}</div>
          <div className="vc-kpi-note">Checked in</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Absent</span>
            <span className="vc-kpi-icon">×</span>
          </div>
          <div className="vc-kpi-value">{absentCount}</div>
          <div className="vc-kpi-note">Marked absent</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Not Checked In</span>
            <span className="vc-kpi-icon">◷</span>
          </div>
          <div className="vc-kpi-value">{expectedCount}</div>
          <div className="vc-kpi-note">Awaiting attendance</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-3.5">
        <select
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed]"
        >
          <option value="ALL">All Zones</option>
          {zoneNames.map((zn) => (
            <option key={zn} value={zn}>
              {zn}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed]"
        >
          <option value="ALL">All Statuses</option>
          <option value="EXPECTED">Not Checked In</option>
          <option value="CHECKED_IN">Checked In</option>
          <option value="COMPLETED">Completed</option>
          <option value="NO_SHOW">Absent</option>
        </select>

        {canMark && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (passCode.trim()) qrScanMutation.mutate(passCode.trim());
            }}
            className="flex gap-2 ml-auto"
          >
            <input
              value={passCode}
              onChange={(e) => setPassCode(e.target.value)}
              placeholder="Paste QR pass token..."
              className="rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed] w-48"
            />
            <Button type="submit" variant="primary" size="sm">
              QR Check-in
            </Button>
          </form>
        )}
      </div>

      <div className="vc-card !p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[650px]">
            <thead>
              <tr>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Volunteer
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Shift
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Check-in
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Status
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-t border-[rgba(139,205,183,0.09)]">
                  <td className="px-4 py-3 text-[11px]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#24483c] text-[#bfe7cb] grid place-items-center text-[9px] font-black">
                        {a.volunteer_name
                          .split(" ")
                          .map((x) => x[0])
                          .slice(0, 2)
                          .join("")}
                      </div>
                      <div>
                        <b className="text-[#e9f2ed]">{a.volunteer_name}</b>
                        <div className="text-[10px] text-[#91a99f]">{a.attendance_code}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">
                    <div>{a.shift_title}</div>
                    <div className="text-[10px] text-[#91a99f]">
                      {a.shift_code} · {a.zone_name}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-[#91a99f]">
                    {a.checked_in_at
                      ? new Date(a.checked_in_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        a.status === "CHECKED_IN" || a.status === "COMPLETED"
                          ? "live"
                          : a.status === "NO_SHOW"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {a.status === "CHECKED_IN"
                        ? "Present"
                        : a.status === "NO_SHOW"
                        ? "Absent"
                        : a.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {canMark && a.status === "EXPECTED" && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              markMutation.mutate({ id: a.id, status: "CHECKED_IN" })
                            }
                          >
                            Check In
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => markMutation.mutate({ id: a.id, status: "NO_SHOW" })}
                          >
                            Absent
                          </Button>
                        </>
                      )}
                      {canMark && a.status === "CHECKED_IN" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => markMutation.mutate({ id: a.id, status: "COMPLETED" })}
                        >
                          Check Out
                        </Button>
                      )}
                      {!canMark && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            try {
                              const res = await api.get<{ token: string }>(
                                `/attendance/${a.id}/qr/`
                              );
                              setQrModal({ shift: a.shift_title, token: res.data.token });
                            } catch (err) {
                              toast.error(extractApiError(err, "Unable to fetch QR token."));
                            }
                          }}
                        >
                          QR Pass
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={!!qrModal} onClose={() => setQrModal(null)} title="Volunteer QR Check-in Pass">
        {qrModal && (
          <div className="space-y-3 text-[12px]">
            <p className="text-[#91a99f]">
              Show this signed token to your Zone Lead for <b>{qrModal.shift}</b>:
            </p>
            <div className="rounded-xl bg-[#091b16] border border-[rgba(139,205,183,0.16)] p-3 font-mono-code text-[11px] break-all text-[#c5e88a]">
              {qrModal.token}
            </div>
            <div className="flex justify-end">
              <Button variant="primary" onClick={() => setQrModal(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
