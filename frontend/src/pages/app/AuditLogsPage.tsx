import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Badge, Button } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { AuditLogItem, PaginatedResponse } from "@/types/domain";

export function AuditLogsPage() {
  const [actionFilter, setActionFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["app-audit-logs"],
    queryFn: async () => (await api.get<PaginatedResponse<AuditLogItem>>("/audit-logs/")).data,
  });

  const logs = data?.results ?? [];

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      const matchesAction = actionFilter === "ALL" || l.action.includes(actionFilter);
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.target_model.toLowerCase().includes(q) ||
        (l.actor_email || "").toLowerCase().includes(q);
      return matchesAction && matchesSearch;
    });
  }, [logs, actionFilter, search]);

  const acceptedCount = logs.filter((l) => l.result === "ALLOWED" || l.result === "ACCEPTED").length;
  const rejectedCount = logs.filter((l) => l.result !== "ALLOWED" && l.result !== "ACCEPTED").length;

  if (isLoading) return <LoadingSkeleton rows={6} />;

  return (
    <div>
      <div className="mb-5">
        <div className="vc-eyebrow">PLATFORM GOVERNANCE</div>
        <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
          Audit Logs
        </h1>
        <p className="text-[12px] text-[#91a99f] m-0">
          Trace important platform actions and changes.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Total Actions</span>
            <span className="vc-kpi-icon">◴</span>
          </div>
          <div className="vc-kpi-value">{data?.count ?? logs.length}</div>
          <div className="vc-kpi-note">Recorded activity</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Accepted</span>
            <span className="vc-kpi-icon">✓</span>
          </div>
          <div className="vc-kpi-value">{acceptedCount}</div>
          <div className="vc-kpi-note">Successful actions</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Rejected</span>
            <span className="vc-kpi-icon">×</span>
          </div>
          <div className="vc-kpi-value">{rejectedCount}</div>
          <div className="vc-kpi-note">Blocked or rejected</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Recent Entries</span>
            <span className="vc-kpi-icon">◷</span>
          </div>
          <div className="vc-kpi-value">{filtered.length}</div>
          <div className="vc-kpi-note">Matching current filter</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-4 mb-4">
        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
            Recent Activity Timeline
          </h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-4">Latest recorded actions</p>
          <div className="grid">
            {filtered.slice(0, 5).map((l) => (
              <div key={l.id} className="vc-timeline-item">
                <div
                  className="vc-timeline-dot"
                  style={l.result !== "ALLOWED" ? { backgroundColor: "#e98f91" } : undefined}
                />
                <div>
                  <strong className="text-[11px] text-[#e9f2ed]">{l.action}</strong>
                  <p className="text-[10px] text-[#91a99f] my-1">
                    {l.target_model} · {l.actor_email || "System"}
                  </p>
                  <div className="flex items-center gap-2 text-[10px] text-[#91a99f]">
                    <span>{new Date(l.created_at).toLocaleString()}</span>
                    <Badge tone={l.result === "ALLOWED" ? "live" : "danger"}>{l.result}</Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">Audit Filters</h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-4">Narrow down the activity history</p>
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1.5">Search</label>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search action, model, or actor..."
                className="w-full rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed] outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1.5">
                Action Type
              </label>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="w-full rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed] outline-none"
              >
                <option value="ALL">All actions</option>
                <option value="CREATE">Created</option>
                <option value="UPDATE">Updated</option>
                <option value="APPROVE">Approved</option>
                <option value="REJECT">Rejected</option>
                <option value="STATUS">Status changed</option>
              </select>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setActionFilter("ALL");
                setSearch("");
              }}
            >
              Reset Filters
            </Button>
          </div>
        </div>
      </div>

      <div className="vc-card !p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[650px]">
            <thead>
              <tr>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Action
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Target
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Actor
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Time
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Result
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-t border-[rgba(139,205,183,0.09)]">
                  <td className="px-4 py-3 text-[11px] font-bold text-[#e9f2ed]">{l.action}</td>
                  <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">{l.target_model}</td>
                  <td className="px-4 py-3 text-[11px] text-[#91a99f]">
                    {l.actor_email || "System"}
                  </td>
                  <td className="px-4 py-3 text-[11px] text-[#91a99f]">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={l.result === "ALLOWED" ? "live" : "danger"}>{l.result}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
