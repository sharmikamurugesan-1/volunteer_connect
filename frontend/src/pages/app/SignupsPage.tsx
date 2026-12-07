import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { PaginatedResponse, SignupItem } from "@/types/domain";

const FILTERS = ["All", "CONFIRMED", "REJECTED", "WITHDRAWN", "CANCELLED"] as const;

export function SignupsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("All");
  const isStaff = user?.role !== "VOLUNTEER";

  const { data, isLoading } = useQuery({
    queryKey: ["app-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "CONFIRMED" | "REJECTED" }) =>
      api.patch(`/signups/${id}/`, { status }),
    onSuccess: (_, vars) => {
      toast.success(vars.status === "CONFIRMED" ? "Signup approved." : "Signup rejected.");
      qc.invalidateQueries({ queryKey: ["app-signups"] });
      qc.invalidateQueries({ queryKey: ["app-shifts"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to update signup.")),
  });

  const withdrawMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/signups/${id}/withdraw/`),
    onSuccess: () => {
      toast.success("Signup withdrawn.");
      qc.invalidateQueries({ queryKey: ["app-signups"] });
      qc.invalidateQueries({ queryKey: ["app-shifts"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to withdraw signup.")),
  });

  const signups = data?.results ?? [];
  const filtered = useMemo(
    () => signups.filter((s) => filter === "All" || s.status === filter),
    [signups, filter]
  );

  if (isLoading) return <LoadingSkeleton rows={6} />;

  return (
    <div>
      <div className="mb-5">
        <div className="vc-eyebrow">{isStaff ? "VOLUNTEER OPERATIONS" : "MY VOLUNTEERING"}</div>
        <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
          {isStaff ? "Signup Management" : "My Signups"}
        </h1>
        <p className="text-[12px] text-[#91a99f] m-0">
          {isStaff
            ? "Review volunteer requests and prevent scheduling conflicts."
            : "Track the status of your volunteer requests."}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Total Signups</span>
            <span className="vc-kpi-icon">☷</span>
          </div>
          <div className="vc-kpi-value">{data?.count ?? signups.length}</div>
          <div className="vc-kpi-note">All requests</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Withdrawn</span>
            <span className="vc-kpi-icon">◷</span>
          </div>
          <div className="vc-kpi-value">{signups.filter((s) => s.status === "WITHDRAWN").length}</div>
          <div className="vc-kpi-note">Voluntarily withdrawn</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Approved</span>
            <span className="vc-kpi-icon">✓</span>
          </div>
          <div className="vc-kpi-value">
            {signups.filter((s) => s.status === "CONFIRMED").length}
          </div>
          <div className="vc-kpi-note">Confirmed assignments</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Rejected</span>
            <span className="vc-kpi-icon">×</span>
          </div>
          <div className="vc-kpi-value">
            {signups.filter((s) => s.status === "REJECTED").length}
          </div>
          <div className="vc-kpi-note">Not approved</div>
        </div>
      </div>

      <div className="vc-card !p-0 overflow-hidden">
        <div className="px-4 pt-4 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
              Volunteer Signups
            </h3>
            <p className="text-[10px] text-[#91a99f] mt-1 m-0">
              Review requests and assignment status
            </p>
          </div>
        </div>

        <div className="flex gap-1.5 flex-wrap px-4 pb-3">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-[9px] text-[10px] border transition-colors ${
                filter === f
                  ? "bg-[#c5e88a] border-[#c5e88a] text-[#17291f] font-extrabold"
                  : "bg-[#102920] border-[rgba(139,205,183,0.13)] text-[#9fb09f]"
              }`}
            >
              {f === "CONFIRMED" ? "Approved" : f === "All" ? "All" : f.charAt(0) + f.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[650px]">
            <thead>
              <tr>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Volunteer
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Selected Shift
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Date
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
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-[11px] text-[#91a99f]">
                    No signups matching this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="border-t border-[rgba(139,205,183,0.09)]">
                    <td className="px-4 py-3 text-[11px]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-[#24483c] text-[#bfe7cb] grid place-items-center text-[9px] font-black">
                          {s.volunteer_name
                            .split(" ")
                            .map((x) => x[0])
                            .slice(0, 2)
                            .join("")}
                        </div>
                        <div>
                          <b className="text-[#e9f2ed]">{s.volunteer_name}</b>
                          <div className="text-[10px] text-[#91a99f]">{s.signup_code}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">
                      <div>{s.shift_title}</div>
                      <div className="text-[10px] text-[#91a99f]">
                        {s.event_title} · {s.zone_name}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#91a99f]">
                      {new Date(s.shift_start_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          s.status === "CONFIRMED"
                            ? "live"
                            : s.status === "REJECTED"
                            ? "danger"
                            : "neutral"
                        }
                      >
                        {s.status === "CONFIRMED" ? "Approved" : s.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        {isStaff && s.status === "CONFIRMED" && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              reviewMutation.mutate({ id: s.id, status: "REJECTED" })
                            }
                          >
                            Reject
                          </Button>
                        )}
                        {!isStaff && s.status === "CONFIRMED" && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => withdrawMutation.mutate(s.id)}
                          >
                            Withdraw
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
