import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { PaginatedResponse, User, UserRole, VolunteerProfile } from "@/types/domain";

export function PeopleTeamsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isAdmin = user?.role === "ADMINISTRATOR";

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [addOpen, setAddOpen] = useState(false);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Volunteer!2026");
  const [requestedRole, setRequestedRole] = useState<UserRole>("VOLUNTEER");

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ["admin-users", search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<User>>("/auth/users/", {
          params: { search: search || undefined },
        })
      ).data,
    enabled: isAdmin,
  });

  const { data: volunteersData, isLoading: volLoading } = useQuery({
    queryKey: ["app-volunteers"],
    queryFn: async () => (await api.get<PaginatedResponse<VolunteerProfile>>("/volunteers/")).data,
    enabled: !isAdmin,
  });

  const createUserMutation = useMutation({
    mutationFn: async () =>
      api.post("/auth/users/", {
        full_name: fullName,
        username,
        email,
        password,
        requested_role: requestedRole,
      }),
    onSuccess: () => {
      toast.success("User account created.");
      setAddOpen(false);
      setFullName("");
      setUsername("");
      setEmail("");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to create user.")),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) =>
      api.post(`/auth/users/${id}/status/`, { is_active }),
    onSuccess: () => {
      toast.success("Account status updated.");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Failed to update status.")),
  });

  const approveRoleMutation = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: UserRole }) =>
      api.post(`/auth/users/${id}/approve-role/`, { role, approval_status: "APPROVED" }),
    onSuccess: () => {
      toast.success("Role approved.");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Failed to approve role.")),
  });

  const users = usersData?.results ?? [];
  const volunteers = volunteersData?.results ?? [];

  const filteredUsers = useMemo(
    () => users.filter((u) => roleFilter === "ALL" || u.role === roleFilter),
    [users, roleFilter]
  );

  if (usersLoading || volLoading) return <LoadingSkeleton rows={6} />;

  if (!isAdmin) {
    return (
      <div>
        <div className="mb-5">
          <div className="vc-eyebrow">VOLUNTEER OPERATIONS</div>
          <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
            Volunteers Directory
          </h1>
          <p className="text-[12px] text-[#91a99f] m-0">
            Active volunteers registered in your scope.
          </p>
        </div>

        <div className="vc-card !p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[600px]">
              <thead>
                <tr>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Volunteer
                  </th>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Email
                  </th>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Skills
                  </th>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {volunteers.map((v) => (
                  <tr key={v.id} className="border-t border-[rgba(139,205,183,0.09)]">
                    <td className="px-4 py-3 text-[11px] font-bold text-[#e9f2ed]">
                      {v.full_name || v.volunteer_code}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#91a99f]">{v.email}</td>
                    <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">
                      {v.skills_summary || "General Support"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="live">{v.approval_status || "APPROVED"}</Badge>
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

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="vc-eyebrow">PLATFORM GOVERNANCE</div>
          <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
            User Management
          </h1>
          <p className="text-[12px] text-[#91a99f] m-0">
            Manage platform accounts, roles and access.
          </p>
        </div>
        <Button variant="primary" onClick={() => setAddOpen(true)}>
          ＋ Add User
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Total Users</span>
            <span className="vc-kpi-icon">♙</span>
          </div>
          <div className="vc-kpi-value">{usersData?.count ?? users.length}</div>
          <div className="vc-kpi-note">Registered accounts</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Volunteers</span>
            <span className="vc-kpi-icon">♡</span>
          </div>
          <div className="vc-kpi-value">
            {users.filter((u) => u.role === "VOLUNTEER").length}
          </div>
          <div className="vc-kpi-note">Active participants</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Organizers</span>
            <span className="vc-kpi-icon">▦</span>
          </div>
          <div className="vc-kpi-value">
            {users.filter((u) => u.role === "ORGANIZER").length}
          </div>
          <div className="vc-kpi-note">Event coordinators</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Zone Leads</span>
            <span className="vc-kpi-icon">⌖</span>
          </div>
          <div className="vc-kpi-value">
            {users.filter((u) => u.role === "ZONE_LEAD").length}
          </div>
          <div className="vc-kpi-note">Zone supervisors</div>
        </div>
      </div>

      <div className="vc-card !p-0 overflow-hidden">
        <div className="px-4 py-4">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">All Users</h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-3">
            Search and manage registered accounts
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email or user ID..."
              className="flex-1 min-w-[200px] rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed] outline-none"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed]"
            >
              <option value="ALL">All Roles</option>
              <option value="VOLUNTEER">Volunteer</option>
              <option value="ORGANIZER">Organizer</option>
              <option value="ZONE_LEAD">Zone Lead</option>
              <option value="ADMINISTRATOR">Administrator</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[700px]">
            <thead>
              <tr>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  User
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Email
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Role
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Status
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Joined
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => (
                <tr key={u.id} className="border-t border-[rgba(139,205,183,0.09)]">
                  <td className="px-4 py-3 text-[11px]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#24483c] text-[#bfe7cb] grid place-items-center text-[9px] font-black">
                        {u.full_name
                          .split(" ")
                          .map((x) => x[0])
                          .slice(0, 2)
                          .join("")}
                      </div>
                      <div>
                        <b className="text-[#e9f2ed]">{u.full_name}</b>
                        <div className="text-[10px] text-[#91a99f]">{u.user_code}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-[#91a99f]">{u.email}</td>
                  <td className="px-4 py-3">
                    <Badge tone="info">{u.role.replace("_", " ")}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={u.is_active ? "live" : "danger"}>
                      {u.is_active ? u.approval_status : "Inactive"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-[#91a99f]">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {u.approval_status === "PENDING" && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => approveRoleMutation.mutate({ id: u.id, role: u.role })}
                        >
                          Approve
                        </Button>
                      )}
                      {u.id !== user?.id && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            toggleStatusMutation.mutate({ id: u.id, is_active: !u.is_active })
                          }
                        >
                          {u.is_active ? "Deactivate" : "Activate"}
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

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add User">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createUserMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Arun Kumar"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Username</label>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="arun_k"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Role</label>
            <select
              value={requestedRole}
              onChange={(e) => setRequestedRole(e.target.value as UserRole)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            >
              <option value="VOLUNTEER">Volunteer</option>
              <option value="ORGANIZER">Organizer</option>
              <option value="ZONE_LEAD">Zone Lead</option>
              <option value="ADMINISTRATOR">Administrator</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">
              Initial Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 mt-2">
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createUserMutation.isPending}>
              {createUserMutation.isPending ? "Saving..." : "Save User"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
