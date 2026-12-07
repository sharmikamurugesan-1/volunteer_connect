import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button } from "@/components/ui/Primitives";

const DEMO_ACCOUNTS: Record<string, { email: string; label: string }> = {
  ADMINISTRATOR: { email: "admin@volunteerconnect.local", label: "Administrator" },
  ORGANIZER: { email: "organizer1@volunteerconnect.local", label: "Organizer" },
  ZONE_LEAD: { email: "zonelead1@volunteerconnect.local", label: "Zone Lead" },
  VOLUNTEER: { email: "volunteer1@volunteerconnect.local", label: "Volunteer" },
};

const SIDEBAR_GROUPS = [
  {
    group: "WORKSPACE",
    items: [
      { label: "Overview", icon: "◫", to: "/app", active: true },
      { label: "Users", icon: "♙", to: "/app/users" },
      { label: "Roles", icon: "◇", to: "/app/roles" },
      { label: "Events", icon: "▦", to: "/events" },
      { label: "Shifts", icon: "◷", to: "/app/shifts" },
      { label: "Signups", icon: "☷", to: "/app/signups" },
      { label: "Zones", icon: "⌖", to: "/app/zones" },
      { label: "Attendance", icon: "✓", to: "/app/attendance" },
    ],
  },
  {
    group: "GOVERNANCE",
    items: [
      { label: "Audit Logs", icon: "◴", to: "/app/audit-logs" },
      { label: "Settings", icon: "⚙", to: "/app/settings" },
    ],
  },
];

interface PublicOverviewResponse {
  total_users: number;
  pending_approvals: number;
  total_events: number;
  active_signups: number;
  active_shifts: number;
  total_shifts: number;
  fill_rate_pct: number;
  role_distribution: {
    volunteer: number;
    organizer: number;
    zone_lead: number;
    administrator: number;
  };
  shift_occupancy: Array<{
    id: string;
    shift_code: string;
    title: string;
    confirmed_count: number;
    capacity: number;
  }>;
  upcoming_events: Array<{
    id: string;
    title: string;
    start_at: string;
    location_name: string;
    status: string;
  }>;
  recent_activity: Array<{
    id: string;
    action: string;
    target_model: string;
    result: string;
    created_at: string;
  }>;
}

export function LandingPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const { data: overview } = useQuery({
    queryKey: ["public-overview"],
    queryFn: async () => (await api.get<PublicOverviewResponse>("/analytics/public-overview/")).data,
  });

  if (user) {
    return <Navigate to="/app" replace />;
  }

  const totalUsers = overview?.total_users ?? 0;
  const dist = overview?.role_distribution ?? {
    volunteer: 0,
    organizer: 0,
    zone_lead: 0,
    administrator: 0,
  };
  const pct = (n: number) => (totalUsers > 0 ? Math.round((n / totalUsers) * 100) : 0);
  const p1 = pct(dist.volunteer);
  const p2 = p1 + pct(dist.organizer);
  const p3 = p2 + pct(dist.zone_lead);
  const shifts = overview?.shift_occupancy ?? [];
  const events = overview?.upcoming_events ?? [];
  const activity = overview?.recent_activity ?? [];

  const handleDemoSwitch = async (roleKey: string) => {
    const account = DEMO_ACCOUNTS[roleKey];
    if (!account) return;
    setSwitching(true);
    try {
      const loggedIn = await login(account.email, "DevPass!2026");
      toast.success(`Signed in as ${loggedIn.full_name} (${account.label})`);
      navigate("/app");
    } catch (err) {
      toast.error(extractApiError(err, "Sign in via /login to access this portal."));
      navigate("/login");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div data-theme="forest-dark" className="vc-app">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-10 bg-[#081511]/75 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Exact 258px Sticky Sidebar from Reference HTML */}
      <aside className={`vc-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="vc-brand">
          <div className="vc-brand-mark">▦</div>
          <span>VOLUNTEERCONNECT</span>
        </div>

        <div className="vc-portal-label">
          <div className="vc-eyebrow">Active Portal</div>
          <h3>Admin Command Center</h3>
          <span className="vc-user-chip">USR-0001 · ADMINISTRATOR</span>
        </div>

        <nav aria-label="Main Navigation" className="vc-nav">
          {SIDEBAR_GROUPS.map((grp) => (
            <div key={grp.group}>
              <div className="vc-nav-group">{grp.group}</div>
              {grp.items.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className={`vc-nav-btn ${item.active ? "active" : ""}`}
                >
                  <span className="w-[19px] text-center text-[14px]">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="vc-sidebar-foot">
          <span>VolunteerConnect</span>
          <span>v1.0</span>
        </div>
      </aside>

      {/* Main Column */}
      <div className="min-w-0 flex flex-col">
        {/* Exact 62px Sticky Topbar from Reference HTML */}
        <header className="vc-topbar">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#143128] px-2.5 py-2 text-[#dce8d8]"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              ☰
            </button>
            <div className="text-[11px] text-[#91a99f] hidden sm:flex items-center gap-2">
              <span>VolunteerConnect</span>
              <span className="text-[#536b58]">›</span>
              <b className="text-[#eaf2e7] font-semibold">Overview</b>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden md:flex items-center gap-2 rounded-full border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-1.5 w-[205px] text-[11px] text-[#91a99f]">
              <span>⌕</span>
              <input
                placeholder="Jump to section..."
                onKeyDown={(e) => {
                  if (e.key === "Enter") navigate("/events");
                }}
                className="w-full bg-transparent border-0 outline-0 text-[#e9f2ed] placeholder:text-[#718476]"
              />
            </div>

            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[rgba(112,214,192,0.25)] bg-[rgba(112,214,192,0.07)] px-3 py-1.5 text-[10px] font-extrabold text-[#70d6c0] whitespace-nowrap">
              <span>◉</span>
              <span>LIVE · LAST UPDATED {clock}</span>
            </div>

            <Link to="/login">
              <Button variant="secondary" size="sm">
                Sign In
              </Button>
            </Link>

            <select
              disabled={switching}
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleDemoSwitch(e.target.value);
              }}
              aria-label="Switch demo role"
              className="rounded-full border border-[rgba(139,205,183,0.16)] bg-[#143128] px-3 py-1.5 text-[11px] text-[#dce8d8] outline-none cursor-pointer"
            >
              <option value="" disabled>
                ♙ &nbsp; Enter Portal...
              </option>
              <option value="ADMINISTRATOR">♙ &nbsp; Administrator</option>
              <option value="ORGANIZER">♙ &nbsp; Organizer</option>
              <option value="ZONE_LEAD">♙ &nbsp; Zone Lead</option>
              <option value="VOLUNTEER">♙ &nbsp; Volunteer</option>
            </select>
          </div>
        </header>

        {/* Exact Reference Content Layout */}
        <main className="flex-1 px-4 py-6 sm:px-7 sm:py-7 max-w-[1660px] w-full mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
            <div>
              <div className="vc-eyebrow">PLATFORM GOVERNANCE</div>
              <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
                Administrator Command Center
              </h1>
              <p className="text-[12px] text-[#91a99f] m-0">
                Monitor users, events and live shift operations.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Link to="/events">
                <Button variant="secondary">View Events</Button>
              </Link>
              <Link to="/login">
                <Button variant="primary">＋ Sign In to Manage</Button>
              </Link>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
            <div className="vc-card vc-kpi">
              <div className="vc-kpi-top">
                <span>Total Users</span>
                <span className="vc-kpi-icon">♙</span>
              </div>
              <div className="vc-kpi-value">{totalUsers}</div>
              <div className="vc-kpi-note">{overview?.pending_approvals ?? 0} pending approvals</div>
            </div>
            <div className="vc-card vc-kpi">
              <div className="vc-kpi-top">
                <span>Total Events</span>
                <span className="vc-kpi-icon">▦</span>
              </div>
              <div className="vc-kpi-value">{overview?.total_events ?? 0}</div>
              <div className="vc-kpi-note">{overview?.active_signups ?? 0} active signups</div>
            </div>
            <div className="vc-card vc-kpi">
              <div className="vc-kpi-top">
                <span>Active Shifts</span>
                <span className="vc-kpi-icon">◷</span>
              </div>
              <div className="vc-kpi-value">{overview?.active_shifts ?? 0}</div>
              <div className="vc-kpi-note">{overview?.total_shifts ?? 0} total scheduled</div>
            </div>
            <div className="vc-card vc-kpi">
              <div className="vc-kpi-top">
                <span>Platform Fill Rate</span>
                <span className="vc-kpi-icon text-[#b6a8e8] bg-[rgba(182,168,232,0.08)]">◉</span>
              </div>
              <div className="vc-kpi-value">{overview?.fill_rate_pct ?? 0}%</div>
              <div className="vc-kpi-note">Across published events</div>
            </div>
          </div>

          {/* Two-Column Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.25fr] gap-4 mb-4">
            <div className="vc-card">
              <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
                Role Distribution
              </h3>
              <p className="text-[10px] text-[#91a99f] mt-1 mb-4">
                Authenticated user breakdown by role
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-[138px_1fr] items-center gap-4">
                <div
                  className="w-[128px] h-[128px] rounded-full grid place-items-center relative mx-auto"
                  style={{
                    background:
                      totalUsers > 0
                        ? `conic-gradient(#c5e88a 0 ${p1}%, #70d6c0 ${p1}% ${p2}%, #9db9ef ${p2}% ${p3}%, #e8d6b5 ${p3}% 100%)`
                        : "conic-gradient(#c5e88a 0 44%, #70d6c0 44% 66%, #9db9ef 66% 88%, #e8d6b5 88% 100%)",
                  }}
                >
                  <div className="absolute inset-[17px] rounded-full bg-[#123027]" />
                  <div className="relative z-10 text-center">
                    <strong className="block font-display text-[22px] text-[#e9f2ed]">
                      {totalUsers}
                    </strong>
                    <span className="text-[8px] text-[#91a99f] tracking-[1px]">ACCOUNTS</span>
                  </div>
                </div>
                <div className="grid gap-2">
                  {[
                    { key: "VOLUNTEER", label: "Volunteers", count: dist.volunteer, color: "#c5e88a" },
                    { key: "ORGANIZER", label: "Organizers", count: dist.organizer, color: "#70d6c0" },
                    { key: "ZONE_LEAD", label: "Zone Leads", count: dist.zone_lead, color: "#9db9ef" },
                    { key: "ADMINISTRATOR", label: "Administrators", count: dist.administrator, color: "#e8d6b5" },
                  ].map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      disabled={switching}
                      onClick={() => handleDemoSwitch(r.key)}
                      className="flex justify-between items-center bg-[rgba(5,21,16,0.46)] hover:bg-[#143329] px-2.5 py-2 rounded-[9px] border border-[rgba(139,205,183,0.08)] text-[10px] text-[#e9f2ed] cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <i
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: r.color }}
                        />
                        {r.label}
                      </span>
                      <b>
                        {r.count} · {pct(r.count)}%
                      </b>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="vc-card">
              <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
                System-Wide Shift Occupancy
              </h3>
              <p className="text-[10px] text-[#91a99f] mt-1 mb-4">
                Live capacity utilization across upcoming shifts
              </p>
              <div className="grid gap-3.5">
                {shifts.length === 0 ? (
                  <div className="text-[11px] text-[#91a99f] py-6 text-center">
                    Sign in or deploy demo data to view live shift occupancy.
                  </div>
                ) : (
                  shifts.slice(0, 4).map((s) => {
                    const pct =
                      s.capacity > 0
                        ? Math.min(100, Math.round((s.confirmed_count / s.capacity) * 100))
                        : 0;
                    return (
                      <div key={s.id}>
                        <div className="flex justify-between gap-2 text-[10px] mb-1.5">
                          <span className="text-[#d9e4d6] truncate">
                            {s.shift_code} · {s.title}
                          </span>
                          <span className="text-[#70d6c0] font-extrabold shrink-0">
                            {s.confirmed_count}/{s.capacity}
                          </span>
                        </div>
                        <div className="vc-track">
                          <div className="vc-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Bottom Grid: Upcoming Events + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <div className="vc-card !p-0 overflow-hidden">
              <div className="px-4 py-4 flex justify-between items-center gap-3">
                <div>
                  <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
                    Upcoming Events
                  </h3>
                  <p className="text-[10px] text-[#91a99f] mt-1 m-0">
                    Published and scheduled events
                  </p>
                </div>
                <Link to="/events">
                  <Button variant="ghost" size="sm">
                    View all →
                  </Button>
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-2.5">
                        Event
                      </th>
                      <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-2.5">
                        Date
                      </th>
                      <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-2.5">
                        Zone
                      </th>
                      <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-2.5">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.slice(0, 5).map((e) => (
                      <tr
                        key={e.id}
                        className="border-t border-[rgba(139,205,183,0.09)] hover:bg-[rgba(190,242,100,0.025)]"
                      >
                        <td className="px-4 py-3 text-[11px] font-semibold text-[#e9f2ed]">
                          {e.title}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">
                          {new Date(e.start_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-[#91a99f]">{e.location_name}</td>
                        <td className="px-4 py-3">
                          <Badge tone="live">{e.status}</Badge>
                        </td>
                      </tr>
                    ))}
                    {events.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center py-6 text-[11px] text-[#91a99f]">
                          No events published yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="vc-card">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
                    Recent Activity
                  </h3>
                  <p className="text-[10px] text-[#91a99f] mt-1 m-0">Latest platform updates</p>
                </div>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Audit logs →
                  </Button>
                </Link>
              </div>
              <div className="grid">
                {activity.map((a) => (
                  <div key={a.id} className="vc-timeline-item">
                    <div className="vc-timeline-dot" />
                    <div>
                      <strong className="text-[11px] text-[#e9f2ed]">{a.action}</strong>
                      <p className="text-[10px] text-[#91a99f] my-1">
                        {a.target_model}
                      </p>
                      <span className="text-[10px] text-[#91a99f]">
                        {new Date(a.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        · {a.result}
                      </span>
                    </div>
                  </div>
                ))}
                {activity.length === 0 && (
                  <div className="text-[11px] text-[#91a99f] py-6 text-center">
                    No recent activity yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
