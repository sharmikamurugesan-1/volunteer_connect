import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Calendar,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  Clock,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLiveSync } from "@/hooks/useLiveSync";
import { FadeInPanel } from "@/components/MotionPrimitives";
import { NotificationPanel } from "@/components/ui/NotificationPanel";

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

export const UNIFIED_NAV_ITEMS: NavItem[] = [
  { to: "/app", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: "/app/events", label: "Events", icon: <Calendar className="h-4 w-4" /> },
  { to: "/app/shifts", label: "Shifts", icon: <Clock className="h-4 w-4" /> },
  { to: "/app/people", label: "People & Teams", icon: <Users className="h-4 w-4" /> },
  { to: "/app/zones", label: "Zones & Attendance", icon: <MapPin className="h-4 w-4" /> },
  { to: "/app/notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
  { to: "/app/profile", label: "My Profile", icon: <UserIcon className="h-4 w-4" /> },
];

const ROLE_LABELS: Record<string, string> = {
  VOLUNTEER: "Volunteer",
  ORGANIZER: "Organizer",
  ZONE_LEAD: "Zone Lead",
  ADMINISTRATOR: "Administrator",
};

export function DashboardLayout({
  title = "VolunteerConnect",
  navItems = UNIFIED_NAV_ITEMS,
}: {
  title?: string;
  navItems?: NavItem[];
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickJump, setQuickJump] = useState("");
  const profileRef = useRef<HTMLDivElement>(null);
  const { status, lastUpdated } = useLiveSync(!!user);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  useEffect(() => {
    if (!profileOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [profileOpen]);

  const activeNav = useMemo(() => {
    return (
      navItems.find((item) =>
        item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
      ) ?? navItems[0]
    );
  }, [navItems, location.pathname]);

  const filteredQuickNav = useMemo(() => {
    if (!quickJump.trim()) return [];
    const q = quickJump.toLowerCase();
    return navItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [navItems, quickJump]);

  const roleLabel = user?.role ? ROLE_LABELS[user.role] ?? "Member" : "Member";
  const initials = (user?.full_name || "VC")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const formattedTime = lastUpdated
    ? lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "Now";

  return (
    <div data-theme="forest-dark" className="min-h-screen flex bg-[#070E0A] text-[#F4F7F2] relative">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#070E0A]/75 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 border-r border-[rgba(244,247,242,0.08)] bg-[#0E1A13] flex flex-col transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "lg:w-[72px]" : "w-[244px]"}`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[rgba(244,247,242,0.08)] px-3.5">
          <Link to="/app" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#BEF264] text-[#070E0A]">
              <CalendarCheck2 className="h-4 w-4" />
            </div>
            {!collapsed && (
              <span className="text-sm font-bold tracking-tight text-[#F4F7F2] truncate">
                VolunteerConnect
              </span>
            )}
          </Link>
          <button
            type="button"
            className="lg:hidden text-[#9BA99E] hover:text-[#F4F7F2]"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-[#9BA99E] hover:bg-[#14261c] hover:text-[#F4F7F2] transition-colors"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav aria-label="Main Navigation" className="flex-1 space-y-1 p-2.5 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={collapsed ? item.label : undefined}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  collapsed ? "justify-center px-2" : ""
                } ${
                  isActive
                    ? "bg-[#BEF264] text-[#070E0A] font-semibold"
                    : "text-[#9BA99E] hover:bg-[#14261c] hover:text-[#F4F7F2]"
                }`
              }
            >
              <span className="shrink-0">{item.icon}</span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[rgba(244,247,242,0.08)] p-3">
          {!collapsed && (
            <div className="mb-2.5 flex items-center gap-2.5 px-1">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#14261c] border border-[rgba(190,242,100,0.25)] text-xs font-bold text-[#BEF264]">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F4F7F2] truncate">{user?.full_name}</div>
                <div className="text-[11px] text-[#9BA99E] truncate">{roleLabel}</div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? "Sign Out" : undefined}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#9BA99E] hover:bg-red-500/10 hover:text-red-300 transition-colors ${
              collapsed ? "justify-center px-2" : ""
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[rgba(244,247,242,0.08)] bg-[#0E1A13]/95 backdrop-blur-xs px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden rounded-lg p-1.5 text-[#9BA99E] hover:bg-[#14261c]"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
              <span className="text-[#9BA99E] hidden sm:inline truncate">{title}</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#9BA99E] hidden sm:inline shrink-0" />
              <span className="font-semibold text-[#F4F7F2] truncate">{activeNav?.label ?? "Dashboard"}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3" aria-live="polite">
            <div className="relative hidden md:block">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#9BA99E]" />
              <input
                type="text"
                value={quickJump}
                onChange={(e) => setQuickJump(e.target.value)}
                placeholder="Go to page..."
                aria-label="Quick page navigation"
                className="w-40 rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] pl-8 pr-3 py-1.5 text-xs text-[#F4F7F2] placeholder:text-[#9BA99E]/70 focus:border-[#BEF264] focus:outline-none"
              />
              {filteredQuickNav.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 rounded-xl border border-[rgba(244,247,242,0.12)] bg-[#0E1A13] p-1 shadow-xl z-50">
                  {filteredQuickNav.map((item) => (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setQuickJump("");
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[#F4F7F2] hover:bg-[#14261c] hover:text-[#BEF264]"
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-2.5 py-1 text-[11px] text-[#9BA99E]">
              <span
                className={`h-2 w-2 rounded-full ${
                  status === "connected" ? "bg-[#34D399]" : "bg-[#FBBF24]"
                }`}
              />
              <span>{status === "connected" ? `Live • ${formattedTime}` : "Syncing..."}</span>
            </div>

            <NotificationPanel enabled={!!user} />

            {/* Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Account menu"
                className="flex items-center gap-2 rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-2.5 py-1.5 text-xs text-[#F4F7F2] hover:border-[rgba(190,242,100,0.3)] transition-colors"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#14261c] text-[10px] font-bold text-[#BEF264]">
                  {initials}
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate font-medium">{user?.full_name}</span>
                <ChevronDown className="h-3 w-3 text-[#9BA99E]" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-[rgba(244,247,242,0.12)] bg-[#0E1A13] p-3 shadow-2xl z-50 text-xs">
                  <div className="pb-2.5 border-b border-[rgba(244,247,242,0.08)]">
                    <div className="font-semibold text-[#F4F7F2] truncate">{user?.full_name}</div>
                    <div className="text-[11px] text-[#9BA99E] mt-0.5">{roleLabel}</div>
                  </div>
                  <div className="pt-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/app/profile");
                      }}
                      className="w-full rounded-lg px-2.5 py-1.5 text-left text-[#F4F7F2] hover:bg-[#14261c]"
                    >
                      My Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/");
                      }}
                      className="w-full rounded-lg px-2.5 py-1.5 text-left text-[#9BA99E] hover:bg-[#14261c] hover:text-[#F4F7F2]"
                    >
                      Public Home
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full rounded-lg px-2.5 py-1.5 text-left text-red-300 hover:bg-red-500/10"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto bg-[#070E0A]">
          <FadeInPanel>
            <Outlet />
          </FadeInPanel>
        </main>
      </div>
    </div>
  );
}
