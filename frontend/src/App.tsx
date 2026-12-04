import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";

import { AuthProvider } from "@/context/AuthContext";
import { MotionRoot } from "@/components/MotionPrimitives";
import { ErrorBoundary, LoadingState } from "@/components/StatusStates";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PublicLayout } from "@/layouts/PublicLayout";
import { DashboardLayout, UNIFIED_NAV_ITEMS } from "@/layouts/DashboardLayout";

import { LandingPage } from "@/pages/public/LandingPage";
import { EventsListPage } from "@/pages/public/EventsListPage";
import { EventDetailPage } from "@/pages/public/EventDetailPage";
import { LoginPage } from "@/pages/public/LoginPage";
import { RegisterPage } from "@/pages/public/RegisterPage";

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
const ZonesAttendancePage = lazy(() =>
  import("@/pages/app/ZonesAttendancePage").then((m) => ({ default: m.ZonesAttendancePage }))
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
        {/* Public Website */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/events" element={<EventsListPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Unified 7-Page Authenticated Workspace */}
        <Route
          path="/app"
          element={
            <ProtectedRoute allowedRoles={["VOLUNTEER", "ORGANIZER", "ZONE_LEAD", "ADMINISTRATOR"]}>
              <DashboardLayout title="VolunteerConnect" navItems={UNIFIED_NAV_ITEMS} />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="shifts" element={<ShiftsPage />} />
          <Route path="people" element={<PeopleTeamsPage />} />
          <Route path="zones" element={<ZonesAttendancePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {/* Legacy Role Entry Redirects */}
        <Route path="/app/volunteer/*" element={<Navigate to="/app" replace />} />
        <Route path="/app/organizer/*" element={<Navigate to="/app" replace />} />
        <Route path="/app/zone/*" element={<Navigate to="/app" replace />} />
        <Route path="/app/admin/*" element={<Navigate to="/app" replace />} />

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
