import React from "react";
import { Link, Outlet } from "react-router-dom";
import { ArrowUpRight, CalendarCheck2, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = React.useState(false);

  return (
    <div data-theme="forest-dark" className="min-h-screen flex flex-col bg-[#09180F] text-[#F2F0D9]">
      <header className="sticky top-0 z-40 border-b border-[rgba(201,244,90,0.16)] bg-[#09180F]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C9F45A] text-[#09180F]">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display text-xl font-extrabold uppercase tracking-wide text-[#F2F0D9]">
                VolunteerConnect
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[rgba(201,244,90,0.3)] bg-[#102719] px-2.5 py-0.5 font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#C9F45A]">
                Live
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-xs font-semibold uppercase tracking-wider text-[#C1CBB9]">
            <a href="/#overview" className="hover:text-[#C9F45A] transition-colors">Overview</a>
            <a href="/#live-planner" className="hover:text-[#C9F45A] transition-colors">Live Planner</a>
            <a href="/#roles" className="hover:text-[#C9F45A] transition-colors">Roles</a>
            <Link to="/events" className="hover:text-[#C9F45A] transition-colors">Events</Link>
            <a href="/#faq" className="hover:text-[#C9F45A] transition-colors">FAQ</a>
            {user ? (
              <Link
                to={user.redirect_portal}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C9F45A] px-5 py-2 text-xs font-bold text-[#09180F] hover:bg-[#B6DC51] transition-colors"
              >
                Open {user.role.replace("_", " ")} Portal
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <div className="flex items-center gap-3 pl-2">
                <Link to="/login" className="px-3 py-2 text-[#F2F0D9] hover:text-[#C9F45A]">
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#C9F45A] px-5 py-2 text-xs font-bold text-[#09180F] hover:bg-[#B6DC51] transition-colors"
                >
                  Get Started
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </nav>

          <button
            className="lg:hidden rounded-lg p-2 text-[#F2F0D9] hover:bg-[#102719]"
            onClick={() => setOpen(!open)}
            aria-label="Toggle Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="lg:hidden border-t border-[rgba(201,244,90,0.16)] bg-[#102719] px-4 py-4 space-y-3 text-sm">
            <a href="/#overview" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F2F0D9]">Overview</a>
            <a href="/#live-planner" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F2F0D9]">Live Shift Planner</a>
            <a href="/#roles" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F2F0D9]">Roles</a>
            <Link to="/events" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F2F0D9]">Explore Events</Link>
            <a href="/#faq" onClick={() => setOpen(false)} className="block py-1.5 font-medium text-[#F2F0D9]">FAQ</a>
            {user ? (
              <Link to={user.redirect_portal} onClick={() => setOpen(false)} className="block rounded-full bg-[#C9F45A] px-4 py-2.5 text-center text-[#09180F] font-bold">
                Open Dashboard
              </Link>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link to="/login" onClick={() => setOpen(false)} className="rounded-full border border-[rgba(201,244,90,0.3)] py-2 text-center font-semibold text-[#F2F0D9]">Sign In</Link>
                <Link to="/register" onClick={() => setOpen(false)} className="rounded-full bg-[#C9F45A] py-2 text-center text-[#09180F] font-bold">Register</Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[rgba(201,244,90,0.16)] bg-[#09180F] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 md:grid-cols-4 text-sm">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 font-display text-lg font-extrabold uppercase tracking-wide text-[#F2F0D9]">
              <CalendarCheck2 className="h-5 w-5 text-[#C9F45A]" />
              VolunteerConnect — Live Shift Planner
            </div>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[#A6B49D]">
              Multi-role volunteer coordination platform engineered for Cybernaut SRS 10 (Version 2.0). Powered by Django 5.1, DRF, Django Channels, Redis, PostgreSQL architecture, and React + TypeScript.
            </p>
          </div>
          <div>
            <div className="font-mono-code font-semibold text-[#C9F45A] mb-3 text-xs uppercase tracking-wider">Platform</div>
            <ul className="space-y-2 text-xs text-[#C1CBB9]">
              <li><Link to="/events" className="hover:text-[#C9F45A]">Explore Events</Link></li>
              <li><a href="/#live-planner" className="hover:text-[#C9F45A]">Live Shift Planner</a></li>
              <li><a href="/#roles" className="hover:text-[#C9F45A]">Role Ecosystem</a></li>
              <li><a href="/#faq" className="hover:text-[#C9F45A]">FAQ</a></li>
            </ul>
          </div>
          <div>
            <div className="font-mono-code font-semibold text-[#C9F45A] mb-3 text-xs uppercase tracking-wider">Access</div>
            <ul className="space-y-2 text-xs text-[#C1CBB9]">
              <li><Link to="/login" className="hover:text-[#C9F45A]">Role Sign In</Link></li>
              <li><Link to="/register" className="hover:text-[#C9F45A]">Volunteer Registration</Link></li>
            </ul>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-[rgba(201,244,90,0.12)] flex flex-col sm:flex-row justify-between gap-2 text-xs text-[#A6B49D]">
          <span>VolunteerConnect — Live Shift Planner (Cybernaut SRS 10 v2.0)</span>
          <span className="font-mono-code text-[#C9F45A]/80">FOREST BLACK • ELECTRIC LIME • WARM IVORY</span>
        </div>
      </footer>
    </div>
  );
}
