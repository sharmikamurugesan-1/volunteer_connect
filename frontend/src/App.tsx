import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";

import { AuthProvider } from "@/context/AuthContext";
import { MotionRoot } from "@/components/MotionPrimitives";
import { ErrorBoundary, LoadingState } from "@/components/StatusStates";
import { DashboardLayout, UNIFIED_NAV_ITEMS } from "@/layouts/DashboardLayout";

const DashboardPage = lazy(() =>
  import("@/pages/app/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const EventsPage = lazy(() =>
  import("@/pages/app/EventsPage").then((m) => ({ default: m.EventsPage }))
);
const ShiftsPage = lazy(() =>
  import("@/pages/app/ShiftsPage").then((m) => ({ default: m.ShiftsPage }))
);
const PeopleTeamsPage = lazy(() =>
  import("@/pages/app/PeopleTeamsPage").then((m) => ({ default: m.PeopleTeamsPage }))
);
const RolesPage = lazy(() =>
  import("@/pages/app/RolesPage").then((m) => ({ default: m.RolesPage }))
);
const SignupsPage = lazy(() =>
  import("@/pages/app/SignupsPage").then((m) => ({ default: m.SignupsPage }))
);
const SchedulePage = lazy(() =>
  import("@/pages/app/SchedulePage").then((m) => ({ default: m.SchedulePage }))
);
const ZonesPage = lazy(() =>
  import("@/pages/app/ZonesPage").then((m) => ({ default: m.ZonesPage }))
);
const AttendancePage = lazy(() =>
  import("@/pages/app/AttendancePage").then((m) => ({ default: m.AttendancePage }))
);
const AuditLogsPage = lazy(() =>
  import("@/pages/app/AuditLogsPage").then((m) => ({ default: m.AuditLogsPage }))
);
const NotificationsPage = lazy(() =>
  import("@/pages/app/NotificationsPage").then((m) => ({ default: m.NotificationsPage }))
);
const ProfilePage = lazy(() =>
  import("@/pages/app/ProfilePage").then((m) => ({ default: m.ProfilePage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000 },
  },
});

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState label="Loading VolunteerConnect..." />}>
      <Routes>
        {/* Direct Open Workspace at / */}
        <Route path="/" element={<DashboardLayout title="VolunteerConnect" navItems={UNIFIED_NAV_ITEMS} />}>
          <Route index element={<DashboardPage />} />
          <Route path="users" element={<PeopleTeamsPage />} />
          <Route path="people" element={<PeopleTeamsPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="shifts" element={<ShiftsPage />} />
          <Route path="signups" element={<SignupsPage />} />
          <Route path="schedule" element={<SchedulePage />} />
          <Route path="zones" element={<ZonesPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="audit-logs" element={<AuditLogsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="settings" element={<ProfilePage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {/* Legacy /app/* & Auth Redirects -> Direct Workspace */}
        <Route path="/app" element={<Navigate to="/" replace />} />
        <Route path="/app/*" element={<Navigate to="/" replace />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/register" element={<Navigate to="/" replace />} />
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
