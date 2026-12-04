import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Activity, AlertTriangle, Calendar, CheckCircle2, ClipboardList, Radio, Shield, Users } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { Badge, Button } from "@/components/ui/Primitives";
import { ChartPanel, InteractiveBarChart, InteractiveDonutChart } from "@/components/ui/Charts";
import {
  ActivityTimeline,
  ConfirmationDialog,
  LoadingSkeleton,
  MetricWidget,
  SearchFilterBar,
  StatusBadge,
} from "@/components/ui/DataWidgets";
import type {
  AnalyticsSummary,
  AuditLogItem,
  EventItem,
  PaginatedResponse,
  User,
  UserRole,
  ZoneItem,
} from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

interface CommandCenterData {
  attendance_counts: { expected: number; checked_in: number; completed: number; no_show: number };
  active_volunteers: number;
  pending_role_approvals: number;
  shift_occupancy: {
    shift_code: string;
    title: string;
    zone_name: string;
    confirmed_count: number;
    capacity: number;
    is_over_capacity: boolean;
  }[];
  critical_alerts?: { severity: string; code: string; message: string }[];
  last_activity: { action: string; target_model: string; result: string; created_at: string }[];
}

export function AdminCommandCenter() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: async () => (await api.get<AnalyticsSummary>("/analytics/summary/")).data,
  });
  const { data: cc } = useQuery({
    queryKey: ["admin-command-center"],
    queryFn: async () => (await api.get<CommandCenterData>("/analytics/command-center/")).data,
  });
  const { data: usersData } = useQuery({
    queryKey: ["admin-users-summary"],
    queryFn: async () => (await api.get<PaginatedResponse<User>>("/auth/users/")).data,
  });
  const { data: auditData } = useQuery({
    queryKey: ["admin-audit-logs"],
    queryFn: async () => (await api.get<PaginatedResponse<AuditLogItem>>("/audit-logs/")).data,
  });

  const users = usersData?.results ?? [];
  const roleCounts = useMemo(() => {
    const counts = { VOLUNTEER: 0, ORGANIZER: 0, ZONE_LEAD: 0, ADMINISTRATOR: 0 };
    for (const u of users) {
      counts[u.role] = (counts[u.role] ?? 0) + 1;
    }
    return counts;
  }, [users]);

  const roleSegments = [
    { label: "Volunteers", value: roleCounts.VOLUNTEER, color: "#C9F45A" },
    { label: "Organizers", value: roleCounts.ORGANIZER, color: "#B6DC51" },
    { label: "Zone Leads", value: roleCounts.ZONE_LEAD, color: "#A6B49D" },
    { label: "Administrators", value: roleCounts.ADMINISTRATOR, color: "#F2F0D9" },
  ];

  const occupancyBars = useMemo(
    () =>
      (cc?.shift_occupancy ?? []).slice(0, 6).map((sh) => ({
        label: `${sh.shift_code} • ${sh.title}`,
        value: sh.confirmed_count,
        max: Math.max(1, sh.capacity),
        tone: (sh.is_over_capacity ? "amber" : "lime") as "amber" | "lime",
      })),
    [cc]
  );

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const alerts = cc?.critical_alerts ?? [];
  const pendingUsers = users.filter((u) => u.approval_status === "PENDING");

  return (
    <div className="space-y-6">
      <div>
        <div className="font-mono-code text-[11px] uppercase tracking-widest text-[#C9F45A]">
          PLATFORM GOVERNANCE
        </div>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#F2F0D9]">
          Administrator Command Center
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricWidget
          label="Total Users"
          value={usersData?.count ?? users.length}
          icon={<Users className="h-4 w-4" />}
          sublabel={`${cc?.pending_role_approvals ?? 0} pending approvals`}
        />
        <MetricWidget
          label="Total Events"
          value={data?.total_events ?? 0}
          icon={<Calendar className="h-4 w-4" />}
          sublabel={`${data?.active_signups ?? 0} active signups`}
        />
        <MetricWidget
          label="Active Shifts"
          value={data?.total_shifts ?? 0}
          accent="ivory"
          icon={<ClipboardList className="h-4 w-4" />}
          sublabel={`${data?.total_confirmed ?? 0}/${data?.total_capacity ?? 0} filled`}
        />
        <MetricWidget
          label="Platform Fill Rate"
          value={data?.fill_rate_pct ?? 0}
          decimals={1}
          suffix="%"
          icon={<CheckCircle2 className="h-4 w-4" />}
          sublabel="Across all published events"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <ChartPanel title="Role Distribution" subtitle="Authenticated user breakdown by RBAC role" className="lg:col-span-5">
          <InteractiveDonutChart
            segments={roleSegments}
            centerLabel="Accounts"
            centerValue={usersData?.count ?? users.length}
          />
        </ChartPanel>

        <ChartPanel
          title="System-Wide Shift Occupancy"
          subtitle="Live capacity utilization across top shifts"
          className="lg:col-span-7"
          isEmpty={occupancyBars.length === 0}
        >
          <InteractiveBarChart data={occupancyBars} />
        </ChartPanel>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
            <h2 className="text-sm font-semibold text-[#F2F0D9]">Critical Operational Alerts</h2>
          </div>
          {alerts.length === 0 ? (
            <EmptyState title="No critical alerts" description="All shifts and capacity thresholds are operating normally." />
          ) : (
            <div className="space-y-2">
              {alerts.map((al, i) => (
                <div key={`${al.code}-${i}`} className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                  <span className="font-mono-code font-bold mr-1.5">{al.code}:</span>
                  {al.message}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F2F0D9]">Pending Administrative Tasks</h2>
            <Link to="/app/admin/users" className="text-xs font-semibold text-[#C9F45A] hover:underline">
              Manage Users & Roles
            </Link>
          </div>
          {pendingUsers.length === 0 ? (
            <EmptyState title="No pending approvals" description="All Organizer and Zone Lead accounts are reviewed." />
          ) : (
            <div className="space-y-2">
              {pendingUsers.slice(0, 5).map((u) => (
                <div key={u.id} className="flex items-center justify-between rounded-xl bg-[#09180F] px-3.5 py-2.5 text-xs border border-[rgba(201,244,90,0.12)]">
                  <div>
                    <span className="font-semibold text-[#F2F0D9]">{u.full_name}</span>
                    <span className="ml-2 font-mono-code text-[#C9F45A]">{u.role}</span>
                  </div>
                  <StatusBadge status={u.approval_status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [pendingChange, setPendingChange] = useState<{
    user: User;
    role: UserRole;
    approval_status: string;
  } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users", search],
    queryFn: async () => (await api.get<PaginatedResponse<User>>("/auth/users/", { params: { search: search || undefined } })).data,
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) =>
      (await api.patch(`/auth/users/${id}/status/`, { is_active, reason: "Admin user status toggle" })).data,
    onSuccess: () => {
      toast.success("User active status updated.");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const approveMutation = useMutation({
    mutationFn: async ({ id, role, approval_status }: { id: string; role: UserRole; approval_status: string }) =>
      (await api.post(`/auth/users/${id}/approve-role/`, { role, approval_status, reason: "Admin governance action" })).data,
    onSuccess: () => {
      toast.success("Role & approval updated.");
      setPendingChange(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const users = (data?.results ?? []).filter((u) => roleFilter === "ALL" || u.role === roleFilter);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Users & Roles</h1>
      <SearchFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search users by name, email, or code...">
        <select
          aria-label="Filter users by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]"
        >
          <option value="ALL">All Roles</option>
          <option value="VOLUNTEER">Volunteer</option>
          <option value="ORGANIZER">Organizer</option>
          <option value="ZONE_LEAD">Zone Lead</option>
          <option value="ADMINISTRATOR">Administrator</option>
        </select>
      </SearchFilterBar>
      {users.length === 0 ? (
        <EmptyState title="No users found" description="No users match your search or role filter." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Approval</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#183522]/40">
                  <td className="px-4 py-3 font-mono-code text-xs text-[#C9F45A]">{u.user_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#F2F0D9]">{u.full_name}</div>
                    <div className="text-xs text-[#A6B49D]">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Assign role for ${u.full_name}`}
                      value={u.role}
                      onChange={(e) =>
                        setPendingChange({
                          user: u,
                          role: e.target.value as UserRole,
                          approval_status: u.approval_status,
                        })
                      }
                      className="rounded-lg border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-2.5 py-1 text-xs text-[#F2F0D9]"
                    >
                      <option value="VOLUNTEER">VOLUNTEER</option>
                      <option value="ORGANIZER">ORGANIZER</option>
                      <option value="ZONE_LEAD">ZONE_LEAD</option>
                      <option value="ADMINISTRATOR">ADMINISTRATOR</option>
                    </select>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={u.approval_status} /></td>
                  <td className="px-4 py-3"><StatusBadge status={u.is_active ? "ACTIVE" : "SUSPENDED"} /></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {u.approval_status !== "APPROVED" && (
                      <Button
                        size="sm"
                        onClick={() => setPendingChange({ user: u, role: u.role, approval_status: "APPROVED" })}
                      >
                        Approve
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleActive.mutate({ id: u.id, is_active: !u.is_active })}
                    >
                      {u.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmationDialog
        open={!!pendingChange}
        onClose={() => setPendingChange(null)}
        onConfirm={() =>
          pendingChange &&
          approveMutation.mutate({
            id: pendingChange.user.id,
            role: pendingChange.role,
            approval_status: pendingChange.approval_status,
          })
        }
        title="Confirm Role Governance Change"
        message={`Apply role=${pendingChange?.role} and status=${pendingChange?.approval_status} for ${pendingChange?.user.full_name}?`}
        confirmLabel="Apply Change"
        danger={pendingChange?.approval_status === "SUSPENDED"}
        isPending={approveMutation.isPending}
      />
    </div>
  );
}

export function AdminRolesPage() {
  const queryClient = useQueryClient();
  const [pendingChange, setPendingChange] = useState<{
    user: User;
    role: UserRole;
    approval_status: string;
  } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => (await api.get<PaginatedResponse<User>>("/auth/users/")).data,
  });

  const approveMutation = useMutation({
    mutationFn: async ({ id, role, approval_status }: { id: string; role: UserRole; approval_status: string }) =>
      (await api.post(`/auth/users/${id}/approve-role/`, { role, approval_status, reason: "Admin governance action" })).data,
    onSuccess: () => {
      toast.success("Role & approval updated.");
      setPendingChange(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const users = data?.results ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Role Management</h1>
      <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Assign Role</th>
              <th className="px-4 py-3">Approval</th>
              <th className="px-4 py-3 text-right">Governance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-[#183522]/40">
                <td className="px-4 py-3">
                  <div className="font-medium text-[#F2F0D9]">{u.full_name}</div>
                  <div className="font-mono-code text-xs text-[#C9F45A]">{u.user_code}</div>
                </td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Role for ${u.full_name}`}
                    value={u.role}
                    onChange={(e) =>
                      setPendingChange({
                        user: u,
                        role: e.target.value as UserRole,
                        approval_status: u.approval_status,
                      })
                    }
                    className="rounded-lg border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-2.5 py-1 text-xs text-[#F2F0D9]"
                  >
                    <option value="VOLUNTEER">VOLUNTEER</option>
                    <option value="ORGANIZER">ORGANIZER</option>
                    <option value="ZONE_LEAD">ZONE_LEAD</option>
                    <option value="ADMINISTRATOR">ADMINISTRATOR</option>
                  </select>
                </td>
                <td className="px-4 py-3"><StatusBadge status={u.approval_status} /></td>
                <td className="px-4 py-3 text-right space-x-2">
                  {u.approval_status !== "APPROVED" && (
                    <Button
                      size="sm"
                      onClick={() =>
                        setPendingChange({ user: u, role: u.role, approval_status: "APPROVED" })
                      }
                    >
                      Approve
                    </Button>
                  )}
                  {u.approval_status === "APPROVED" && u.role !== "ADMINISTRATOR" && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        setPendingChange({ user: u, role: u.role, approval_status: "SUSPENDED" })
                      }
                    >
                      Suspend
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmationDialog
        open={!!pendingChange}
        onClose={() => setPendingChange(null)}
        onConfirm={() =>
          pendingChange &&
          approveMutation.mutate({
            id: pendingChange.user.id,
            role: pendingChange.role,
            approval_status: pendingChange.approval_status,
          })
        }
        title="Confirm Role Governance Change"
        message={`Apply role=${pendingChange?.role} and status=${pendingChange?.approval_status} for ${pendingChange?.user.full_name}?`}
        confirmLabel="Apply Change"
        danger={pendingChange?.approval_status === "SUSPENDED"}
        isPending={approveMutation.isPending}
      />
    </div>
  );
}

export function AdminEventOversightPage() {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["admin-events", search],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/", { params: { search: search || undefined } })).data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const events = data?.results ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">System-Wide Event Management</h1>
      <SearchFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search platform events..." />
      {events.length === 0 ? (
        <EmptyState title="No events" description="No events exist in the system yet." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[rgba(201,244,90,0.14)] text-xs uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Organizer</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
              {events.map((evt) => (
                <tr key={evt.id} className="hover:bg-[#183522]/40">
                  <td className="px-4 py-3 font-mono-code text-xs text-[#C9F45A]">{evt.event_code}</td>
                  <td className="px-4 py-3 font-medium text-[#F2F0D9]">{evt.title}</td>
                  <td className="px-4 py-3 text-xs text-[#C1CBB9]">{evt.organizer_name}</td>
                  <td className="px-4 py-3"><StatusBadge status={evt.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminZonesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-zones"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  const zones = data?.results ?? [];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Zone Management</h1>
      {zones.length === 0 ? (
        <EmptyState title="No zones" description="No zones configured yet." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {zones.map((z) => (
            <div key={z.id} className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-2">
              <div className="font-mono-code text-xs text-[#C9F45A]">{z.zone_code} • {z.event_code}</div>
              <div className="font-semibold text-[#F2F0D9]">{z.name}</div>
              <div className="text-xs text-[#A6B49D]">Event: {z.event_title}</div>
              <div className="text-xs text-[#C1CBB9]">Lead: {z.zone_lead_name ?? "Unassigned"}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminAnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: async () => (await api.get<AnalyticsSummary>("/analytics/summary/")).data,
  });
  const { data: cc } = useQuery({
    queryKey: ["admin-analytics-cc"],
    queryFn: async () => (await api.get<CommandCenterData>("/analytics/command-center/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  const att = cc?.attendance_counts ?? { expected: 0, checked_in: 0, completed: 0, no_show: 0 };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Platform Analytics</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricWidget label="Active Signups" value={data?.active_signups ?? 0} />
        <MetricWidget label="Total Capacity" value={data?.total_capacity ?? 0} accent="ivory" />
        <MetricWidget label="Fill Rate" value={data?.fill_rate_pct ?? 0} decimals={1} suffix="%" />
      </div>
      <ChartPanel title="Global Attendance Distribution" subtitle="Platform-wide check-in and completion status">
        <InteractiveDonutChart
          segments={[
            { label: "Checked In", value: att.checked_in, color: "#C9F45A" },
            { label: "Completed", value: att.completed, color: "#B6DC51" },
            { label: "Expected", value: att.expected, color: "#A6B49D" },
            { label: "No Show", value: att.no_show, color: "#EF4444" },
          ]}
          centerLabel="Records"
          centerValue={att.checked_in + att.completed + att.expected + att.no_show}
        />
      </ChartPanel>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["admin-audit-logs", search],
    queryFn: async () => (await api.get<PaginatedResponse<AuditLogItem>>("/audit-logs/", { params: { search: search || undefined } })).data,
  });

  const allLogs = data?.results ?? [];
  const actions = Array.from(new Set(allLogs.map((l) => l.action)));
  const logs = allLogs.filter((l) => {
    if (actionFilter !== "ALL" && l.action !== actionFilter) return false;
    if (dateFilter && !l.created_at.startsWith(dateFilter)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Immutable Audit Logs</h1>
      <SearchFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search action or target...">
        <select
          aria-label="Filter by action"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]"
        >
          <option value="ALL">All Actions</option>
          {actions.map((act) => (
            <option key={act} value={act}>{act}</option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Filter audit logs by date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]"
        />
      </SearchFilterBar>
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : logs.length === 0 ? (
        <EmptyState title="No audit records" description="Audit entries matching your filters will appear here." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[rgba(201,244,90,0.14)] uppercase text-[#A6B49D]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(201,244,90,0.1)]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#183522]/40">
                  <td className="px-4 py-3 font-mono-code text-[#A6B49D]">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3 text-[#C1CBB9]">{log.actor_role} {log.actor_code ? `(${log.actor_code})` : ""}</td>
                  <td className="px-4 py-3 font-mono-code text-[#C9F45A]">{log.action}</td>
                  <td className="px-4 py-3 text-[#C1CBB9]">{log.target_model}</td>
                  <td className="px-4 py-3"><StatusBadge status={log.result} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminSystemActivityPage() {
  const { data: health, isLoading } = useQuery({
    queryKey: ["system-health"],
    queryFn: async () => (await api.get<{ status: string; database?: string; redis?: string }>("/health/")).data,
  });
  const { data: auditData } = useQuery({
    queryKey: ["admin-security-events"],
    queryFn: async () => (await api.get<PaginatedResponse<AuditLogItem>>("/audit-logs/")).data,
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;

  const securityEvents = (auditData?.results ?? []).filter((log) =>
    ["LOGIN", "LOGOUT", "REGISTER", "ROLE", "USER_STATUS", "FORBIDDEN", "REJECTED"].some((kw) =>
      `${log.action} ${log.result}`.toUpperCase().includes(kw)
    )
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="font-mono-code text-[11px] uppercase tracking-widest text-[#C9F45A]">
          TECHNICAL TELEMETRY
        </div>
        <h1 className="mt-1 font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">System Activity & Health</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricWidget
          label="API & ASGI Health"
          value={health?.status ?? "OK"}
          icon={<Activity className="h-4 w-4" />}
          sublabel="Django 5.1 + Daphne ASGI"
        />
        <MetricWidget
          label="Channel Layer"
          value="Redis Active"
          icon={<Radio className="h-4 w-4" />}
          sublabel="Real-time WebSocket pub/sub"
        />
        <MetricWidget
          label="Security Events"
          value={securityEvents.length}
          accent="ivory"
          icon={<Shield className="h-4 w-4" />}
          sublabel="Auth, RBAC & account status changes"
        />
      </div>

      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#F2F0D9]">Authentication & Security Event Stream</h2>
        {securityEvents.length === 0 ? (
          <EmptyState title="No security events recorded" description="Authentication and role governance events will appear here." />
        ) : (
          <ActivityTimeline
            items={securityEvents.slice(0, 12).map((ev) => ({
              id: ev.id,
              title: `${ev.action} • ${ev.actor_role}`,
              subtitle: `${ev.reason || ev.target_model} • Result: ${ev.result}`,
              timestamp: new Date(ev.created_at).toLocaleTimeString(),
              tone: ev.result === "SUCCESS" ? "live" : "warning",
            }))}
          />
        )}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const { data: health } = useQuery({
    queryKey: ["system-health"],
    queryFn: async () => (await api.get<{ status: string; database?: string; redis?: string }>("/health/")).data,
  });

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Platform Settings</h1>
      <div className="rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F2F0D9]">
          <Shield className="h-4 w-4 text-[#C9F45A]" />
          <span>Active Security & Concurrency Policies (Read-Only Backend Configuration)</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-xl bg-[#09180F] p-4 border border-[rgba(201,244,90,0.12)]">
            <div className="text-[#A6B49D]">Authentication & CSRF</div>
            <div className="mt-1 font-semibold text-[#C9F45A]">Session + HttpOnly Cookie + CSRF Enforced</div>
          </div>
          <div className="rounded-xl bg-[#09180F] p-4 border border-[rgba(201,244,90,0.12)]">
            <div className="text-[#A6B49D]">Capacity Policy (CP-5)</div>
            <div className="mt-1 font-semibold text-[#C9F45A]">Preserves Confirmed Roster • Blocks New Signups</div>
          </div>
          <div className="rounded-xl bg-[#09180F] p-4 border border-[rgba(201,244,90,0.12)]">
            <div className="text-[#A6B49D]">Backend Health</div>
            <div className="mt-1 font-mono-code text-[#F2F0D9]">{health?.status ?? "OK"}</div>
          </div>
          <div className="rounded-xl bg-[#09180F] p-4 border border-[rgba(201,244,90,0.12)]">
            <div className="text-[#A6B49D]">Realtime Channel Layer</div>
            <div className="mt-1 font-semibold text-[#F2F0D9]">Django Channels + Redis</div>
          </div>
        </div>
        <Badge tone="neutral">Platform settings are governed by Django server configuration.</Badge>
      </div>
    </div>
  );
}
