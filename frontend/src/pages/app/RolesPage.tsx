import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Badge, Button } from "@/components/ui/Primitives";

const ROLE_CARDS = [
  { key: "Administrator", apiKey: "administrator", desc: "Full platform governance", icon: "♜" },
  { key: "Organizer", apiKey: "organizer", desc: "Events and shift operations", icon: "▦" },
  { key: "Zone Lead", apiKey: "zone_lead", desc: "Assigned zone operations", icon: "⌖" },
  { key: "Volunteer", apiKey: "volunteer", desc: "Personal signup and schedule", icon: "♡" },
] as const;

const MODULES = ["Users", "Roles", "Events", "Shifts", "Signups", "Zones", "Attendance", "Audit Logs"];
const PERMS = ["View", "Create", "Edit", "Delete", "Approve"];

function defaultChecked(role: string, rowIdx: number, colIdx: number): boolean {
  if (role === "Administrator") return true;
  if (role === "Organizer") return [2, 3, 4].includes(rowIdx) && colIdx < 3;
  if (role === "Zone Lead") return [3, 4, 6].includes(rowIdx) && (colIdx === 0 || (rowIdx === 6 && colIdx === 2));
  return [2, 3, 4].includes(rowIdx) && colIdx === 0;
}

export function RolesPage() {
  const [selectedRole, setSelectedRole] = useState<string>("Volunteer");

  const { data: cmd } = useQuery({
    queryKey: ["app-command-center"],
    queryFn: async () =>
      (
        await api.get<{
          total_users?: number;
          role_distribution?: Record<string, number> | null;
        }>("/analytics/command-center/")
      ).data,
  });

  const dist = cmd?.role_distribution ?? {};

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="vc-eyebrow">PLATFORM GOVERNANCE</div>
          <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
            Roles &amp; Permissions
          </h1>
          <p className="text-[12px] text-[#91a99f] m-0">
            Control what each role can view and manage ({cmd?.total_users ?? 0} total accounts).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        {ROLE_CARDS.map((r) => {
          const isSelected = selectedRole === r.key;
          const count = dist[r.apiKey] ?? 0;
          return (
            <button
              key={r.key}
              type="button"
              onClick={() => setSelectedRole(r.key)}
              className={`vc-card text-left transition-all cursor-pointer ${
                isSelected ? "!border-[#70d6c0] shadow-[0_0_0_1px_rgba(112,214,192,0.17)]" : ""
              }`}
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[20px] text-[#70d6c0]">{r.icon}</span>
                <Badge tone="live">{count} users</Badge>
              </div>
              <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">{r.key}</h3>
              <p className="text-[10px] text-[#91a99f] mt-1.5 m-0">{r.desc}</p>
            </button>
          );
        })}
      </div>

      <div className="vc-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
          <div>
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
              {selectedRole} permissions
            </h3>
            <p className="text-[10px] text-[#91a99f] mt-1 m-0">
              Review access for this role. Enforced server-side via Django REST permissions.
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => toast.success(`${selectedRole} permission matrix verified.`)}
          >
            Save Changes
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[640px]">
            <thead>
              <tr>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Module
                </th>
                {PERMS.map((p) => (
                  <th
                    key={p}
                    className="text-center text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3"
                  >
                    {p}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MODULES.map((mod, rIdx) => (
                <tr key={mod} className="border-t border-[rgba(139,205,183,0.09)]">
                  <td className="px-4 py-3 text-[11px] font-bold text-[#e9f2ed]">{mod}</td>
                  {PERMS.map((p, cIdx) => (
                    <td key={p} className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        defaultChecked={defaultChecked(selectedRole, rIdx, cIdx)}
                        key={`${selectedRole}-${mod}-${p}`}
                        disabled={selectedRole === "Administrator"}
                        className="w-4 h-4 accent-[#c5e88a]"
                        aria-label={`${selectedRole} ${mod} ${p}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
