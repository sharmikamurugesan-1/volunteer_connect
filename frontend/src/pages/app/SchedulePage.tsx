import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Badge, Button } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { PaginatedResponse, SignupItem } from "@/types/domain";

export function SchedulePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["app-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });

  const confirmed = (data?.results ?? []).filter((s) => s.status === "CONFIRMED");

  if (isLoading) return <LoadingSkeleton rows={5} />;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="vc-eyebrow">MY VOLUNTEERING</div>
          <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
            My Schedule
          </h1>
          <p className="text-[12px] text-[#91a99f] m-0">Your confirmed volunteer assignments.</p>
        </div>
        <Link to="/app/shifts">
          <Button variant="primary">＋ Find More Shifts</Button>
        </Link>
      </div>

      <div className="vc-card !p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[600px]">
            <thead>
              <tr>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Date
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Shift
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Event
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Zone
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {confirmed.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-[11px] text-[#91a99f]">
                    No confirmed shifts in your schedule yet.
                  </td>
                </tr>
              ) : (
                confirmed.map((s) => (
                  <tr key={s.id} className="border-t border-[rgba(139,205,183,0.09)]">
                    <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">
                      {new Date(s.shift_start_at).toLocaleString([], {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="px-4 py-3 text-[11px] font-bold text-[#e9f2ed]">
                      {s.shift_title}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#91a99f]">{s.event_title}</td>
                    <td className="px-4 py-3 text-[11px] text-[#91a99f]">{s.zone_name}</td>
                    <td className="px-4 py-3">
                      <Badge tone="live">Approved</Badge>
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
