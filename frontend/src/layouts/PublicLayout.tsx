import React from "react";
import { Link, Outlet } from "react-router-dom";
import { ArrowUpRight, CalendarCheck2, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = React.useState(false);

  return (
    <div data-theme="forest-dark" className="min-h-screen flex flex-col bg-[#070E0A] text-[#F4F7F2]">
      <header className="sticky top-0 z-40 border-b border-[rgba(244,247,242,0.08)] bg-[#070E0A]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#BEF264] text-[#070E0A]">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#F4F7F2]">
              VolunteerConnect
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-xs font-semibold text-[#9BA99E]">
            <a href="/#features" className="hover:text-[#F4F7F2] transition-colors">Overview</a>
            <a href="/#live-planner" className="hover:text-[#F4F7F2] transition-colors">Shifts</a>
            <Link to="/events" className="hover:text-[#F4F7F2] transition-colors">Events</Link>
            <a href="/#how-it-works" className="hover:text-[#F4F7F2] transition-colors">How It Works</a>
            <a href="/#faq" className="hover:text-[#F4F7F2] transition-colors">FAQ</a>
            {user ? (
              <Link
                to="/app"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#BEF264] px-4 py-2 text-xs font-bold text-[#070E0A] hover:bg-[#a8df4c] transition-colors"
              >
                Open Dashboard
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <div className="flex items-center gap-3 pl-2">
                <Link to="/login" className="px-3 py-2 text-[#F4F7F2] hover:text-[#BEF264]">
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#BEF264] px-4 py-2 text-xs font-bold text-[#070E0A] hover:bg-[#a8df4c] transition-colors"
                >
                  Get Started
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </nav>

          <button
            type="button"
            className="lg:hidden rounded-lg p-2 text-[#F4F7F2] hover:bg-[#0E1A13]"
            onClick={() => setOpen(!open)}
            aria-label="Toggle Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="lg:hidden border-t border-[rgba(244,247,242,0.08)] bg-[#0E1A13] px-4 py-4 space-y-3 text-sm">
            <a href="/#features" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F4F7F2]">Overview</a>
            <a href="/#live-planner" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F4F7F2]">Shifts</a>
            <Link to="/events" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F4F7F2]">Events</Link>
            <a href="/#how-it-works" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F4F7F2]">How It Works</a>
            <a href="/#faq" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F4F7F2]">FAQ</a>
            {user ? (
              <Link to="/app" onClick={() => setOpen(false)} className="block rounded-xl bg-[#BEF264] px-4 py-2.5 text-center text-[#070E0A] font-bold">
                Open Dashboard
              </Link>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link to="/login" onClick={() => setOpen(false)} className="rounded-xl border border-[rgba(244,247,242,0.14)] py-2 text-center font-semibold text-[#F4F7F2]">Sign In</Link>
                <Link to="/register" onClick={() => setOpen(false)} className="rounded-xl bg-[#BEF264] py-2 text-center text-[#070E0A] font-bold">Get Started</Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[rgba(244,247,242,0.08)] bg-[#070E0A] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 md:grid-cols-4 text-sm">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 text-base font-bold text-[#F4F7F2]">
              <CalendarCheck2 className="h-5 w-5 text-[#BEF264]" />
              VolunteerConnect
            </div>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-[#9BA99E]">
              A clean, modern platform for discovering community events, booking volunteer shifts, coordinating event zones, and tracking attendance.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[#F4F7F2] mb-2.5 text-xs">Platform</div>
            <ul className="space-y-2 text-xs text-[#9BA99E]">
              <li><Link to="/events" className="hover:text-[#BEF264]">Explore Events</Link></li>
              <li><a href="/#live-planner" className="hover:text-[#BEF264]">Shifts & Schedule</a></li>
              <li><a href="/#features" className="hover:text-[#BEF264]">7-Page Workspace</a></li>
              <li><a href="/#faq" className="hover:text-[#BEF264]">FAQ</a></li>
            </ul>
          </div>
          <div>
            <div className="font-semibold text-[#F4F7F2] mb-2.5 text-xs">Account</div>
            <ul className="space-y-2 text-xs text-[#9BA99E]">
              <li><Link to="/login" className="hover:text-[#BEF264]">Sign In</Link></li>
              <li><Link to="/register" className="hover:text-[#BEF264]">Join as Volunteer</Link></li>
            </ul>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-[rgba(244,247,242,0.06)] flex flex-col sm:flex-row justify-between gap-2 text-xs text-[#9BA99E]">
          <span>VolunteerConnect • Community Coordination Platform</span>
          <span>Events • Shifts • People & Teams • Zones & Attendance</span>
        </div>
      </footer>
    </div>
  );
}
