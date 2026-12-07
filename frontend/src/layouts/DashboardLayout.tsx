import React, { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  MapPin,
  Menu,
  Search,
  Settings,
  Shield,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLiveSync } from "@/hooks/useLiveSync";
import { FadeInPanel } from "@/components/MotionPrimitives";
import { NotificationPanel } from "@/components/ui/NotificationPanel";
import type { UserRole } from "@/types/domain";

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

export interface NavGroup {
  group: string;
  items: NavItem[];
}

export const UNIFIED_NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: "/users", label: "Users", icon: <Users className="h-4 w-4" /> },
  { to: "/roles", label: "Roles", icon: <Shield className="h-4 w-4" /> },
  { to: "/events", label: "Events", icon: <Calendar className="h-4 w-4" /> },
  { to: "/shifts", label: "Shifts", icon: <Clock className="h-4 w-4" /> },
  { to: "/signups", label: "Signups", icon: <Award className="h-4 w-4" /> },
  { to: "/zones", label: "Zones", icon: <MapPin className="h-4 w-4" /> },
  { to: "/attendance", label: "Attendance", icon: <CheckCircle2 className="h-4 w-4" /> },
  { to: "/audit-logs", label: "Audit Logs", icon: <Activity className="h-4 w-4" /> },
  { to: "/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
];

function getRoleNavGroups(role?: string): NavGroup[] {
  switch (role) {
    case "ADMINISTRATOR":
      return [
        {
          group: "WORKSPACE",
          items: [
            { to: "/", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
            { to: "/users", label: "Users", icon: <Users className="h-4 w-4" /> },
            { to: "/roles", label: "Roles", icon: <Shield className="h-4 w-4" /> },
            { to: "/events", label: "Events", icon: <Calendar className="h-4 w-4" /> },
            { to: "/shifts", label: "Shifts", icon: <Clock className="h-4 w-4" /> },
            { to: "/signups", label: "Signups", icon: <Award className="h-4 w-4" /> },
            { to: "/zones", label: "Zones", icon: <MapPin className="h-4 w-4" /> },
            { to: "/attendance", label: "Attendance", icon: <CheckCircle2 className="h-4 w-4" /> },
          ],
        },
        {
          group: "GOVERNANCE",
          items: [
            { to: "/audit-logs", label: "Audit Logs", icon: <Activity className="h-4 w-4" /> },
            { to: "/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
          ],
        },
      ];
    case "ORGANIZER":
      return [
        {
          group: "OPERATIONS",
          items: [
            { to: "/", label: "My Dashboard", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
            { to: "/events", label: "My Events", icon: <Calendar className="h-4 w-4" /> },
            { to: "/shifts", label: "Shift Planner", icon: <Clock className="h-4 w-4" /> },
            { to: "/signups", label: "Signups", icon: <Award className="h-4 w-4" /> },
            { to: "/users", label: "Volunteers", icon: <Users className="h-4 w-4" /> },
            { to: "/attendance", label: "Attendance", icon: <CheckCircle2 className="h-4 w-4" /> },
            { to: "/notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
            { to: "/profile", label: "My Profile", icon: <UserIcon className="h-4 w-4" /> },
          ],
        },
      ];
    case "ZONE_LEAD":
      return [
        {
          group: "ZONE OPERATIONS",
          items: [
            { to: "/", label: "My Dashboard", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
            { to: "/users", label: "My Volunteers", icon: <Users className="h-4 w-4" /> },
            { to: "/shifts", label: "Zone Shifts", icon: <Clock className="h-4 w-4" /> },
            { to: "/signups", label: "Assignments", icon: <Award className="h-4 w-4" /> },
            { to: "/attendance", label: "Attendance", icon: <CheckCircle2 className="h-4 w-4" /> },
            { to: "/notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
            { to: "/profile", label: "My Profile", icon: <UserIcon className="h-4 w-4" /> },
          ],
        },
      ];
    default:
      return [
        {
          group: "MY VOLUNTEERING",
          items: [
            { to: "/", label: "My Dashboard", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
            { to: "/events", label: "Find Events", icon: <Calendar className="h-4 w-4" /> },
            { to: "/shifts", label: "Available Shifts", icon: <Clock className="h-4 w-4" /> },
            { to: "/schedule", label: "My Schedule", icon: <CheckCircle2 className="h-4 w-4" /> },
            { to: "/signups", label: "My Signups", icon: <Award className="h-4 w-4" /> },
            { to: "/notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
            { to: "/profile", label: "My Profile", icon: <UserIcon className="h-4 w-4" /> },
          ],
        },
      ];
  }
}

const ROLE_LABELS: Record<string, string> = {
  VOLUNTEER: "Volunteer",
  ORGANIZER: "Organizer",
  ZONE_LEAD: "Zone Lead",
  ADMINISTRATOR: "Administrator",
};

export function DashboardLayout({
  title = "VolunteerConnect",
}: {
  title?: string;
  navItems?: NavItem[];
}) {
  const { user, switchRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickJump, setQuickJump] = useState("");
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );
  const { status } = useLiveSync(!!user);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const navGroups = useMemo(() => getRoleNavGroups(user?.role), [user?.role]);
  const flatNavItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);

  const activeNav = useMemo(() => {
    return (
      flatNavItems.find((item) =>
        item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
      ) ?? flatNavItems[0]
    );
  }, [flatNavItems, location.pathname]);

  const filteredQuickNav = useMemo(() => {
    if (!quickJump.trim()) return [];
    const q = quickJump.toLowerCase();
    return flatNavItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [flatNavItems, quickJump]);

  const roleLabel = user?.role ? ROLE_LABELS[user.role] ?? "Administrator" : "Administrator";
  const portalTitle = user?.role === "ADMINISTRATOR" ? "Admin Command Center" : `${roleLabel} Portal`;
  const roleChip = `${user?.user_code || "USR-0001"} · ${(user?.role || "ADMINISTRATOR").replace("_", " ")}`;

  const handleRoleSwitch = async (nextRole: UserRole) => {
    await switchRole(nextRole);
    navigate("/");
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

      {/* Left Sidebar (258px sticky) */}
      <aside className={`vc-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="vc-brand justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-[#e9f2ed] no-underline">
            <div className="vc-brand-mark">▦</div>
            <span>VOLUNTEERCONNECT</span>
          </Link>
          <button
            type="button"
            className="lg:hidden text-[#91a99f] hover:text-[#e9f2ed]"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="vc-portal-label">
          <div className="vc-eyebrow">Active Portal</div>
          <h3>{portalTitle}</h3>
          <span className="vc-user-chip">{roleChip}</span>
        </div>

        <nav aria-label="Main Navigation" className="vc-nav">
          {navGroups.map((grp) => (
            <div key={grp.group}>
              <div className="vc-nav-group">{grp.group}</div>
              {grp.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) => `vc-nav-btn ${isActive ? "active" : ""}`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </NavLink>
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
        <header className="vc-topbar">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#143128] px-2.5 py-2 text-[#dce8d8]"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-[11px] text-[#91a99f] hidden sm:flex items-center gap-2">
              <span>{title}</span>
              <span className="text-[#536b58]">›</span>
              <b className="text-[#eaf2e7] font-semibold">{activeNav?.label ?? "Overview"}</b>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative hidden md:block">
              <div className="flex items-center gap-2 rounded-full border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-1.5 w-[205px]">
                <Search className="h-3.5 w-3.5 text-[#91a99f] shrink-0" />
                <input
                  type="text"
                  value={quickJump}
                  onChange={(e) => setQuickJump(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && filteredQuickNav[0]) {
                      navigate(filteredQuickNav[0].to);
                      setQuickJump("");
                    }
                  }}
                  placeholder="Jump to section..."
                  aria-label="Jump to section"
                  className="w-full bg-transparent border-0 outline-0 text-[11px] text-[#e9f2ed] placeholder:text-[#718476]"
                />
              </div>
              {filteredQuickNav.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-[rgba(139,205,183,0.2)] bg-[#102820] p-1 shadow-2xl z-50">
                  {filteredQuickNav.map((item) => (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setQuickJump("");
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#e9f2ed] hover:bg-[#143329] hover:text-[#c5e88a]"
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[rgba(112,214,192,0.25)] bg-[rgba(112,214,192,0.07)] px-3 py-1.5 text-[10px] font-extrabold text-[#70d6c0] whitespace-nowrap">
              <span>{status === "connected" ? "◉" : "◌"}</span>
              <span>LIVE · LAST UPDATED {clockText}</span>
            </div>

            <NotificationPanel enabled={!!user} />

            <select
              value={user?.role || "ADMINISTRATOR"}
              onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
              aria-label="Switch portal role"
              className="rounded-full border border-[rgba(139,205,183,0.16)] bg-[#143128] px-3 py-1.5 text-[11px] text-[#dce8d8] outline-none cursor-pointer hover:border-[rgba(112,214,192,0.4)] transition-colors"
            >
              <option value="ADMINISTRATOR">♙ &nbsp; Administrator</option>
              <option value="ORGANIZER">♙ &nbsp; Organizer</option>
              <option value="ZONE_LEAD">♙ &nbsp; Zone Lead</option>
              <option value="VOLUNTEER">♙ &nbsp; Volunteer</option>
            </select>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-7 sm:py-7 max-w-[1660px] w-full mx-auto">
          <FadeInPanel>
            <Outlet />
          </FadeInPanel>
        </main>
      </div>
    </div>
  );
}
