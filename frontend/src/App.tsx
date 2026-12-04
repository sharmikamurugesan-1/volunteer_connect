import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import {
  Activity,
  BarChart3,
  Bell,
  Calendar,
  CheckSquare,
  ClipboardList,
  Compass,
  FileSearch,
  Gauge,
  LayoutDashboard,
  MapPin,
  Radio,
  Settings,
  Shield,
  UserCheck,
  UserCog,
  Users,
} from "lucide-react";

import { AuthProvider } from "@/context/AuthContext";
import { MotionRoot } from "@/components/MotionPrimitives";
import { ErrorBoundary, LoadingState } from "@/components/StatusStates";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PublicLayout } from "@/layouts/PublicLayout";
import { DashboardLayout } from "@/layouts/DashboardLayout";

import { LandingPage } from "@/pages/public/LandingPage";
import { EventsListPage } from "@/pages/public/EventsListPage";
import { EventDetailPage } from "@/pages/public/EventDetailPage";
import { LoginPage } from "@/pages/public/LoginPage";
import { RegisterPage } from "@/pages/public/RegisterPage";

const VolunteerDashboard = lazy(() =>
  import("@/pages/volunteer/VolunteerPortal").then((m) => ({ default: m.VolunteerDashboard }))
);
const VolunteerExplorePage = lazy(() =>
  import("@/pages/volunteer/VolunteerPortal").then((m) => ({ default: m.VolunteerExplorePage }))
);
const VolunteerRegistrationsPage = lazy(() =>
  import("@/pages/volunteer/VolunteerPortal").then((m) => ({ default: m.VolunteerRegistrationsPage }))
);
const VolunteerSchedulePage = lazy(() =>
  import("@/pages/volunteer/VolunteerPortal").then((m) => ({ default: m.VolunteerSchedulePage }))
);
const VolunteerAttendancePage = lazy(() =>
  import("@/pages/volunteer/VolunteerPortal").then((m) => ({ default: m.VolunteerAttendancePage }))
);
const VolunteerAnnouncementsPage = lazy(() =>
  import("@/pages/volunteer/VolunteerPortal").then((m) => ({ default: m.VolunteerAnnouncementsPage }))
);
const VolunteerProfilePage = lazy(() =>
  import("@/pages/volunteer/VolunteerPortal").then((m) => ({ default: m.VolunteerProfilePage }))
);

const OrganizerDashboard = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerDashboard }))
);
const OrganizerEventsPage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerEventsPage }))
);
const OrganizerEventOperationsPage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerEventOperationsPage }))
);
const OrganizerShiftsPage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerShiftsPage }))
);
const OrganizerRosterPage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerRosterPage }))
);
const OrganizerZonesPage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerZonesPage }))
);
const OrganizerCapacityPage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerCapacityPage }))
);
const OrganizerAttendancePage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerAttendancePage }))
);
const OrganizerAnnouncementsPage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerAnnouncementsPage }))
);
const OrganizerAnalyticsPage = lazy(() =>
  import("@/pages/organizer/OrganizerPortal").then((m) => ({ default: m.OrganizerAnalyticsPage }))
);

const ZoneLeadDashboard = lazy(() =>
  import("@/pages/zonelead/ZoneLeadPortal").then((m) => ({ default: m.ZoneLeadDashboard }))
);
const ZoneMyZonePage = lazy(() =>
  import("@/pages/zonelead/ZoneLeadPortal").then((m) => ({ default: m.ZoneMyZonePage }))
);
const ZoneAssignedShiftsPage = lazy(() =>
  import("@/pages/zonelead/ZoneLeadPortal").then((m) => ({ default: m.ZoneAssignedShiftsPage }))
);
const ZoneRosterPage = lazy(() =>
  import("@/pages/zonelead/ZoneLeadPortal").then((m) => ({ default: m.ZoneRosterPage }))
);
const ZoneAttendancePage = lazy(() =>
  import("@/pages/zonelead/ZoneLeadPortal").then((m) => ({ default: m.ZoneAttendancePage }))
);
const ZoneAnnouncementsPage = lazy(() =>
  import("@/pages/zonelead/ZoneLeadPortal").then((m) => ({ default: m.ZoneAnnouncementsPage }))
);
const ZoneLiveUpdatesPage = lazy(() =>
  import("@/pages/zonelead/ZoneLeadPortal").then((m) => ({ default: m.ZoneLiveUpdatesPage }))
);

const AdminCommandCenter = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminCommandCenter }))
);
const AdminUsersPage = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminUsersPage }))
);
const AdminRolesPage = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminRolesPage }))
);
const AdminEventOversightPage = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminEventOversightPage }))
);
const AdminZonesPage = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminZonesPage }))
);
const AdminAnalyticsPage = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminAnalyticsPage }))
);
const AdminAuditLogsPage = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminAuditLogsPage }))
);
const AdminSystemActivityPage = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminSystemActivityPage }))
);
const AdminSettingsPage = lazy(() =>
  import("@/pages/admin/AdminPortal").then((m) => ({ default: m.AdminSettingsPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000 },
  },
});

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState label="Loading VolunteerConnect workspace..." />}>
      <Routes>
        {/* Public Website */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/events" element={<EventsListPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Volunteer Portal */}
        <Route
          path="/app/volunteer"
          element={
            <ProtectedRoute allowedRoles={["VOLUNTEER"]}>
              <DashboardLayout
                title="Volunteer Portal"
                navItems={[
                  { to: "/app/volunteer", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
                  { to: "/app/volunteer/explore", label: "Explore Events", icon: <Compass className="h-4 w-4" /> },
                  { to: "/app/volunteer/registrations", label: "My Signups", icon: <ClipboardList className="h-4 w-4" /> },
                  { to: "/app/volunteer/schedule", label: "My Schedule", icon: <Calendar className="h-4 w-4" /> },
                  { to: "/app/volunteer/attendance", label: "Attendance", icon: <CheckSquare className="h-4 w-4" /> },
                  { to: "/app/volunteer/announcements", label: "Announcements", icon: <Bell className="h-4 w-4" /> },
                  { to: "/app/volunteer/profile", label: "Profile", icon: <UserCheck className="h-4 w-4" /> },
                ]}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<VolunteerDashboard />} />
          <Route path="explore" element={<VolunteerExplorePage />} />
          <Route path="registrations" element={<VolunteerRegistrationsPage />} />
          <Route path="schedule" element={<VolunteerSchedulePage />} />
          <Route path="attendance" element={<VolunteerAttendancePage />} />
          <Route path="announcements" element={<VolunteerAnnouncementsPage />} />
          <Route path="profile" element={<VolunteerProfilePage />} />
        </Route>

        {/* Organizer Portal */}
        <Route
          path="/app/organizer"
          element={
            <ProtectedRoute allowedRoles={["ORGANIZER", "ADMINISTRATOR"]}>
              <DashboardLayout
                title="Organizer Portal"
                navItems={[
                  { to: "/app/organizer", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
                  { to: "/app/organizer/events", label: "Events", icon: <Calendar className="h-4 w-4" /> },
                  { to: "/app/organizer/capacity", label: "Shift Planner", icon: <Gauge className="h-4 w-4" /> },
                  { to: "/app/organizer/roster", label: "Volunteers", icon: <Users className="h-4 w-4" /> },
                  { to: "/app/organizer/zones", label: "Zones", icon: <MapPin className="h-4 w-4" /> },
                  { to: "/app/organizer/attendance", label: "Attendance", icon: <CheckSquare className="h-4 w-4" /> },
                  { to: "/app/organizer/announcements", label: "Announcements", icon: <Bell className="h-4 w-4" /> },
                  { to: "/app/organizer/analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
                ]}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<OrganizerDashboard />} />
          <Route path="events" element={<OrganizerEventsPage />} />
          <Route path="events/:id" element={<OrganizerEventOperationsPage />} />
          <Route path="shifts" element={<OrganizerShiftsPage />} />
          <Route path="roster" element={<OrganizerRosterPage />} />
          <Route path="zones" element={<OrganizerZonesPage />} />
          <Route path="capacity" element={<OrganizerCapacityPage />} />
          <Route path="attendance" element={<OrganizerAttendancePage />} />
          <Route path="announcements" element={<OrganizerAnnouncementsPage />} />
          <Route path="analytics" element={<OrganizerAnalyticsPage />} />
        </Route>

        {/* Zone Lead Portal */}
        <Route
          path="/app/zone"
          element={
            <ProtectedRoute allowedRoles={["ZONE_LEAD", "ORGANIZER", "ADMINISTRATOR"]}>
              <DashboardLayout
                title="Zone Lead Portal"
                navItems={[
                  { to: "/app/zone", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
                  { to: "/app/zone/my-zone", label: "My Zone", icon: <MapPin className="h-4 w-4" /> },
                  { to: "/app/zone/roster", label: "Shift Roster", icon: <Users className="h-4 w-4" /> },
                  { to: "/app/zone/attendance", label: "Attendance", icon: <CheckSquare className="h-4 w-4" /> },
                  { to: "/app/zone/announcements", label: "Announcements", icon: <Bell className="h-4 w-4" /> },
                  { to: "/app/zone/live", label: "Live Updates", icon: <Radio className="h-4 w-4" /> },
                ]}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<ZoneLeadDashboard />} />
          <Route path="my-zone" element={<ZoneMyZonePage />} />
          <Route path="shifts" element={<ZoneAssignedShiftsPage />} />
          <Route path="roster" element={<ZoneRosterPage />} />
          <Route path="attendance" element={<ZoneAttendancePage />} />
          <Route path="announcements" element={<ZoneAnnouncementsPage />} />
          <Route path="live" element={<ZoneLiveUpdatesPage />} />
        </Route>

        {/* Administrator Command Center */}
        <Route
          path="/app/admin"
          element={
            <ProtectedRoute allowedRoles={["ADMINISTRATOR"]}>
              <DashboardLayout
                title="Admin Command Center"
                navItems={[
                  { to: "/app/admin", label: "Overview", icon: <Shield className="h-4 w-4" />, end: true },
                  { to: "/app/admin/users", label: "Users & Roles", icon: <UserCog className="h-4 w-4" /> },
                  { to: "/app/admin/events", label: "Events", icon: <Calendar className="h-4 w-4" /> },
                  { to: "/app/admin/zones", label: "Zones", icon: <MapPin className="h-4 w-4" /> },
                  { to: "/app/admin/analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
                  { to: "/app/admin/audit-logs", label: "Audit Logs", icon: <FileSearch className="h-4 w-4" /> },
                  { to: "/app/admin/activity", label: "System Activity", icon: <Activity className="h-4 w-4" /> },
                  { to: "/app/admin/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
                ]}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminCommandCenter />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="roles" element={<AdminRolesPage />} />
          <Route path="events" element={<AdminEventOversightPage />} />
          <Route path="zones" element={<AdminZonesPage />} />
          <Route path="analytics" element={<AdminAnalyticsPage />} />
          <Route path="audit-logs" element={<AdminAuditLogsPage />} />
          <Route path="activity" element={<AdminSystemActivityPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionRoot>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
              <Toaster richColors position="bottom-right" />
            </BrowserRouter>
          </AuthProvider>
        </QueryClientProvider>
      </MotionRoot>
    </ErrorBoundary>
  );
}
