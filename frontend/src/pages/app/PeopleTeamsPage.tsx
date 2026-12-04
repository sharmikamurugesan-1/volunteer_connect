import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Users } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button } from "@/components/ui/Primitives";
import { ConfirmationDialog, LoadingSkeleton, SearchFilterBar } from "@/components/ui/DataWidgets";
import type { PaginatedResponse, SignupItem, User, UserRole, ZoneItem } from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

const ROLE_LABELS: Record<string, string> = {
  VOLUNTEER: "Volunteer",
  ORGANIZER: "Organizer",
  ZONE_LEAD: "Zone Lead",
  ADMINISTRATOR: "Administrator",
};

function Avatar({ name }: { name: string }) {
  const initials = (name || "VC")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#14261c] border border-[rgba(190,242,100,0.22)] text-xs font-bold text-[#BEF264]">
      {initials}
    </div>
  );
}

export function PeopleTeamsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === "ADMINISTRATOR";
  const isStaff = user?.role === "ORGANIZER" || user?.role === "ZONE_LEAD" || isAdmin;

  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState("ALL");
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    target: User;
    role: UserRole;
    approval_status: string;
  } | null>(null);

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ["app-people-users", search],
    queryFn: async () =>
      (await api.get<PaginatedResponse<User>>("/auth/users/", { params: { search: search || undefined } })).data,
    enabled: isAdmin,
  });

  const { data: signupsData, isLoading: signupsLoading } = useQuery({
    queryKey: ["app-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });

  const { data: zonesData } = useQuery({
    queryKey: ["app-zones-all"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/")).data,
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ id, role, approval_status }: { id: string; role: UserRole; approval_status: string }) =>
      (await api.post(`/auth/users/${id}/approve-role/`, { role, approval_status, reason: "Team update" })).data,
    onSuccess: () => {
      toast.success("Team role updated.");
      setPendingRoleChange(null);
      queryClient.invalidateQueries({ queryKey: ["app-people-users"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) =>
      (await api.patch(`/auth/users/${id}/status/`, { is_active, reason: "Account status update" })).data,
    onSuccess: () => {
      toast.success("Account status updated.");
      queryClient.invalidateQueries({ queryKey: ["app-people-users"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const users = useMemo(() => {
    return (usersData?.results ?? []).filter((u) => teamFilter === "ALL" || u.role === teamFilter);
  }, [usersData, teamFilter]);

  const activeSignups = useMemo(() => {
    return (signupsData?.results ?? []).filter((s) => {
      if (s.status !== "CONFIRMED") return false;
      if (teamFilter !== "ALL" && s.zone_name !== teamFilter) return false;
      if (search && !`${s.volunteer_name} ${s.shift_title} ${s.zone_name}`.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [signupsData, teamFilter, search]);

  const zoneNames = useMemo(
    () => Array.from(new Set((zonesData?.results ?? []).map((z) => z.name))),
    [zonesData]
  );

  // Group active signups by Zone Team
  const groupedByZone = useMemo(() => {
    const map = new Map<string, SignupItem[]>();
    for (const s of activeSignups) {
      const list = map.get(s.zone_name) ?? [];
      list.push(s);
      map.set(s.zone_name, list);
    }
    return Array.from(map.entries());
  }, [activeSignups]);

  if ((isAdmin && usersLoading) || (!isAdmin && signupsLoading)) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F7F2]">People & Teams</h1>
        <p className="mt-1 text-sm text-[#9BA99E]">
          {isAdmin
            ? "Manage volunteers, zone leads, and event organizers across your community."
            : "View team assignments, active volunteers, and zone groupings."}
        </p>
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={isAdmin ? "Search people by name or email..." : "Search team members or zones..."}
      >
        {isAdmin ? (
          <select
            aria-label="Filter by team role"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
          >
            <option value="ALL">All Teams</option>
            <option value="VOLUNTEER">Volunteers</option>
            <option value="ZONE_LEAD">Zone Leads</option>
            <option value="ORGANIZER">Organizers</option>
            <option value="ADMINISTRATOR">Administrators</option>
          </select>
        ) : (
          <select
            aria-label="Filter by zone team"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
          >
            <option value="ALL">All Zone Teams</option>
            {zoneNames.map((zn) => (
              <option key={zn} value={zn}>
                {zn}
              </option>
            ))}
          </select>
        )}
      </SearchFilterBar>

      {isAdmin ? (
        users.length === 0 ? (
          <EmptyState title="No team members found" description="Try adjusting your search or team filter." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={u.full_name} />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#F4F7F2] truncate">{u.full_name}</div>
                      <div className="text-xs text-[#9BA99E] truncate">{u.email}</div>
                    </div>
                  </div>
                  <Badge tone={u.is_active ? "live" : "danger"}>{u.is_active ? "Active" : "Paused"}</Badge>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[rgba(244,247,242,0.06)]">
                  <select
                    aria-label={`Change team role for ${u.full_name}`}
                    value={u.role}
                    onChange={(e) =>
                      setPendingRoleChange({
                        target: u,
                        role: e.target.value as UserRole,
                        approval_status: u.approval_status,
                      })
                    }
                    className="rounded-lg border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-2.5 py-1.5 text-xs text-[#F4F7F2]"
                  >
                    <option value="VOLUNTEER">Volunteer</option>
                    <option value="ZONE_LEAD">Zone Lead</option>
                    <option value="ORGANIZER">Organizer</option>
                    <option value="ADMINISTRATOR">Administrator</option>
                  </select>
                  <div className="flex items-center gap-1.5">
                    {u.approval_status !== "APPROVED" && (
                      <Button
                        size="sm"
                        onClick={() =>
                          setPendingRoleChange({ target: u, role: u.role, approval_status: "APPROVED" })
                        }
                      >
                        Approve
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleActiveMutation.mutate({ id: u.id, is_active: !u.is_active })}
                    >
                      {u.is_active ? "Pause" : "Activate"}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : groupedByZone.length === 0 ? (
        <EmptyState
          title="No active team assignments yet"
          description={
            isStaff
              ? "Volunteers who book shifts in your events or zones will appear here."
              : "Book a shift on the Shifts page to join an event zone team."
          }
        />
      ) : (
        <div className="space-y-6">
          {groupedByZone.map(([zoneName, members]) => (
            <div key={zoneName} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#F4F7F2] flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#BEF264]" />
                  {zoneName}
                </h2>
                <Badge tone="info">{members.length} members</Badge>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-4 flex items-center gap-3.5"
                  >
                    <Avatar name={m.volunteer_name} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm text-[#F4F7F2] truncate">{m.volunteer_name}</div>
                      <div className="text-xs text-[#9BA99E] truncate">{m.shift_title}</div>
                      <div className="mt-1 text-[11px] text-[#34D399]">{m.event_title}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={!!pendingRoleChange}
        onClose={() => setPendingRoleChange(null)}
        onConfirm={() =>
          pendingRoleChange &&
          updateRoleMutation.mutate({
            id: pendingRoleChange.target.id,
            role: pendingRoleChange.role,
            approval_status: pendingRoleChange.approval_status,
          })
        }
        title="Confirm Team Update"
        message={`Update ${pendingRoleChange?.target.full_name} to ${
          pendingRoleChange ? ROLE_LABELS[pendingRoleChange.role] : ""
        }?`}
        confirmLabel="Save Change"
        isPending={updateRoleMutation.isPending}
      />
    </div>
  );
}
