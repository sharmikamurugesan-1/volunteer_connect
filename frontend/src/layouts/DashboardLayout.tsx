import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RefreshCw,
  Search,
  User as UserIcon,
  X,
} from "lucide-react";
import { motion } from "motion/react";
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

export function DashboardLayout({ title, navItems }: { title: string; navItems: NavItem[] }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickJump, setQuickJump] = useState("");
  const profileRef = useRef<HTMLDivElement>(null);
  const { status, lastUpdated, retryNow } = useLiveSync(!!user);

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

  const formattedTime = lastUpdated ? lastUpdated.toLocaleTimeString() : "—";

  return (
    <div data-theme="forest-dark" className="min-h-screen flex bg-[#09180F] text-[#F2F0D9] relative">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#09180F]/75 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 border-r border-[rgba(201,244,90,0.16)] bg-[#102719] flex flex-col transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "lg:w-[76px]" : "w-[250px]"}`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[rgba(201,244,90,0.16)] px-3.5">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#C9F45A] text-[#09180F] shadow-[0_0_16px_rgba(201,244,90,0.25)]">
              <CalendarCheck2 className="h-4 w-4" />
            </div>
            {!collapsed && (
              <span className="font-display text-base font-extrabold uppercase tracking-wide text-[#F2F0D9] truncate">
                VolunteerConnect
              </span>
            )}
          </Link>
          <button
            type="button"
            className="lg:hidden text-[#A6B49D] hover:text-[#F2F0D9]"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close Sidebar"
          >
            <X className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-[#A6B49D] hover:bg-[#183522] hover:text-[#C9F45A] transition-colors"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {!collapsed ? (
          <div className="px-4 py-3.5 border-b border-[rgba(201,244,90,0.16)]">
            <div className="font-mono-code text-[10px] uppercase tracking-widest text-[#A6B49D]">Active Portal</div>
            <div className="mt-0.5 text-sm font-bold text-[#F2F0D9] truncate">{title}</div>
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#C9F45A]/30 bg-[#183522] px-2.5 py-0.5 font-mono-code text-[11px] text-[#C9F45A]">
              {user?.user_code} • {user?.role}
            </div>
          </div>
        ) : (
          <div className="py-3 border-b border-[rgba(201,244,90,0.16)] flex justify-center">
            <span
              title={`${title} (${user?.role})`}
              className="rounded-lg border border-[#C9F45A]/30 bg-[#183522] px-2 py-1 font-mono-code text-[10px] text-[#C9F45A]"
            >
              {user?.role?.slice(0, 3)}
            </span>
          </div>
        )}

        <nav aria-label="Portal Navigation" className="flex-1 space-y-1 p-2.5 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={collapsed ? item.label : undefined}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  collapsed ? "justify-center px-2" : ""
                } ${
                  isActive
                    ? "text-[#09180F] font-bold"
                    : "text-[#C1CBB9] hover:bg-[#183522] hover:text-[#F2F0D9]"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="vc-sidebar-active"
                      className="absolute inset-0 rounded-xl bg-[#C9F45A] shadow-[0_0_20px_rgba(201,244,90,0.22)]"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10 transition-transform duration-150 group-hover:scale-110">
                    {item.icon}
                  </span>
                  {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[rgba(201,244,90,0.16)] p-2.5">
          {!collapsed && (
            <div className="mb-2 px-2">
              <div className="text-xs font-semibold text-[#F2F0D9] truncate">{user?.full_name}</div>
              <div className="text-[11px] text-[#A6B49D] truncate">{user?.email}</div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? "Sign Out" : undefined}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#C1CBB9] hover:bg-red-500/15 hover:text-red-300 transition-colors ${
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
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[rgba(201,244,90,0.16)] bg-[#102719]/95 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden rounded-lg p-1.5 text-[#C1CBB9] hover:bg-[#183522]"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open Sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
              <span className="text-[#A6B49D] hidden sm:inline truncate">{title}</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#A6B49D] hidden sm:inline shrink-0" />
              <span className="font-semibold text-[#F2F0D9] truncate">{activeNav?.label ?? "Overview"}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3" aria-live="polite">
            {/* Quick Route Search */}
            <div className="relative hidden md:block">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#A6B49D]" />
              <input
                type="text"
                value={quickJump}
                onChange={(e) => setQuickJump(e.target.value)}
                placeholder="Jump to section..."
                aria-label="Quick portal navigation"
                className="w-44 rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#09180F] pl-8 pr-3 py-1.5 text-xs text-[#F2F0D9] placeholder:text-[#A6B49D]/70 focus:border-[#C9F45A] focus:outline-none"
              />
              {filteredQuickNav.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 rounded-xl border border-[rgba(201,244,90,0.22)] bg-[#102719] p-1 shadow-xl z-50">
                  {filteredQuickNav.map((item) => (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setQuickJump("");
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[#F2F0D9] hover:bg-[#183522] hover:text-[#C9F45A]"
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {status === "connected" ? (
              <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[#C9F45A]/35 bg-[#183522] px-3 py-1 text-xs font-mono-code text-[#C9F45A]">
                <Radio className="h-3.5 w-3.5" />
                <span>Live • Last updated {formattedTime}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-mono-code text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{status === "reconnecting" ? "Reconnecting..." : "Disconnected"}</span>
              </div>
            )}

            <NotificationPanel enabled={!!user} />

            {/* Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Open profile menu"
                className="flex items-center gap-2 rounded-xl border border-[rgba(201,244,90,0.18)] bg-[#183522]/70 px-2.5 py-1.5 text-xs text-[#F2F0D9] hover:border-[#C9F45A] transition-colors"
              >
                <UserIcon className="h-3.5 w-3.5 text-[#C9F45A]" />
                <span className="hidden sm:inline max-w-[100px] truncate font-medium">{user?.full_name}</span>
                <ChevronDown className="h-3 w-3 text-[#A6B49D]" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[rgba(201,244,90,0.22)] bg-[#102719] p-3 shadow-2xl z-50 text-xs">
                  <div className="pb-2.5 border-b border-[rgba(201,244,90,0.14)]">
                    <div className="font-semibold text-[#F2F0D9] truncate">{user?.full_name}</div>
                    <div className="font-mono-code text-[10px] text-[#C9F45A] mt-0.5">
                      {user?.user_code} • {user?.role}
                    </div>
                  </div>
                  <div className="pt-2 space-y-1">
                    {user?.role === "VOLUNTEER" && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          navigate("/app/volunteer/profile");
                        }}
                        className="w-full rounded-lg px-2.5 py-1.5 text-left text-[#C1CBB9] hover:bg-[#183522] hover:text-[#F2F0D9]"
                      >
                        Profile Settings
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/events");
                      }}
                      className="w-full rounded-lg px-2.5 py-1.5 text-left text-[#C1CBB9] hover:bg-[#183522] hover:text-[#F2F0D9]"
                    >
                      Public Event Directory
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full rounded-lg px-2.5 py-1.5 text-left text-red-300 hover:bg-red-500/15"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {(status === "disconnected" || status === "reconnecting") && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 sm:px-6"
          >
            <span>
              Live WebSocket connection lost. Displayed vacancies and schedules may be stale (last updated{" "}
              <strong className="font-mono-code">{formattedTime}</strong>).
            </span>
            <button
              type="button"
              onClick={retryNow}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 font-semibold text-amber-200 hover:bg-amber-500/30"
            >
              <RefreshCw className="h-3 w-3" />
              Retry Now
            </button>
          </div>
        )}

        <main className="relative flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto bg-[#09180F]">
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(201,244,90,0.04),transparent_42%),radial-gradient(circle_at_15%_85%,rgba(39,74,50,0.14),transparent_48%)]"
          />
          <div className="relative z-10">
            <FadeInPanel>
              <Outlet />
            </FadeInPanel>
          </div>
        </main>
      </div>
    </div>
  );
}
