import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { EmptyState, LoadingState, PermissionDeniedState } from "@/components/StatusStates";
import { prefersReducedMotion } from "@/components/MotionPrimitives";
import { EventsListPage } from "@/pages/public/EventsListPage";
import { VolunteerExplorePage, VolunteerRegistrationsPage } from "@/pages/volunteer/VolunteerPortal";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { AuthProvider } from "@/context/AuthContext";
import { api } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
  extractApiError: vi.fn((e: { response?: { data?: { error?: { message?: string } } } }) =>
    e?.response?.data?.error?.message || "Request failed"
  ),
}));

function renderWithQuery(ui: React.ReactElement, initialPath = "/") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("VolunteerConnect Frontend Unit & Integration Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: { count: 0, results: [] } });
  });

  it("renders the public landing page headline", async () => {
    render(<App />);
    expect(await screen.findByText(/Make every volunteer shift/i)).toBeInTheDocument();
    expect(screen.getByText(/Seven focused pages for volunteers and organizers/i)).toBeInTheDocument();
  });

  it("renders LoadingState with status label", () => {
    render(<LoadingState label="Syncing shifts..." />);
    expect(screen.getByText("Syncing shifts...")).toBeInTheDocument();
  });

  it("renders EmptyState with title and description", () => {
    render(<EmptyState title="No shifts" description="Check back soon." />);
    expect(screen.getByText("No shifts")).toBeInTheDocument();
    expect(screen.getByText("Check back soon.")).toBeInTheDocument();
  });

  it("renders PermissionDeniedState with 403 message and portal link", () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route
            path="*"
            element={<PermissionDeniedState requiredRoles={["ADMINISTRATOR"]} currentRole="VOLUNTEER" homePath="/app/volunteer" />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText(/403 — Access Denied/i)).toBeInTheDocument();
    expect(screen.getByText(/Return to Authorized Portal/i)).toHaveAttribute("href", "/app/volunteer");
  });

  it("detects reduced motion preference safely", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
    expect(prefersReducedMotion()).toBe(true);
  });

  it("filters events in EventsListPage via server-side search query", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        count: 1,
        results: [
          {
            id: "evt-1",
            event_code: "EVT-0001",
            title: "Food Relief Drive",
            description: "Desc",
            location_name: "Hall A",
            start_at: new Date().toISOString(),
            end_at: new Date().toISOString(),
            status: "PUBLISHED",
            zone_count: 2,
            shift_count: 3,
          },
        ],
      },
    });
    renderWithQuery(<EventsListPage />);
    expect(await screen.findByText("Food Relief Drive")).toBeInTheDocument();
    const input = screen.getByPlaceholderText(/Search events/i);
    fireEvent.change(input, { target: { value: "Greenathon" } });
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith("/events/", {
        params: expect.objectContaining({ search: "Greenathon", page: 1 }),
      });
    });
  });

  it("handles VolunteerExplorePage signup and Idempotency-Key header", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        count: 1,
        results: [
          {
            id: "shf-1",
            shift_code: "SHF-0001",
            title: "Morning Desk",
            event_title: "Relief Drive",
            zone_name: "Zone A",
            start_at: new Date().toISOString(),
            end_at: new Date().toISOString(),
            capacity: 5,
            confirmed_count: 2,
            vacancies: 3,
            status: "PUBLISHED",
          },
        ],
      },
    });
    vi.mocked(api.post).mockResolvedValueOnce({ data: { id: "sgn-1", status: "CONFIRMED" } });

    renderWithQuery(<VolunteerExplorePage />);
    const btn = await screen.findByRole("button", { name: /Sign Up/i });
    fireEvent.click(btn);
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        "/signups/",
        { shift: "shf-1" },
        expect.objectContaining({ headers: expect.objectContaining({ "Idempotency-Key": expect.stringMatching(/^signup-shf-1-/) }) })
      );
    });
  });

  it("handles VolunteerRegistrationsPage withdrawal action", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        count: 1,
        results: [
          {
            id: "sgn-1",
            signup_code: "SGN-0001",
            shift_title: "Morning Desk",
            event_title: "Relief Drive",
            zone_name: "Zone A",
            status: "CONFIRMED",
          },
        ],
      },
    });
    vi.mocked(api.post).mockResolvedValueOnce({ data: { id: "sgn-1", status: "WITHDRAWN" } });

    renderWithQuery(<VolunteerRegistrationsPage />);
    const withdrawBtn = await screen.findByRole("button", { name: /^Withdraw$/i });
    fireEvent.click(withdrawBtn);
    const confirmBtn = await screen.findByRole("button", { name: /Withdraw Shift/i });
    fireEvent.click(confirmBtn);
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/signups/sgn-1/withdraw/");
    });
  });

  it("renders DashboardLayout with unified navigation and live sync indicator", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        user: {
          id: "u1",
          user_code: "USR-0001",
          full_name: "Maya Nair",
          email: "vol@test.local",
          role: "VOLUNTEER",
          approval_status: "APPROVED",
          is_active: true,
          redirect_portal: "/app/volunteer",
        },
        volunteer_profile: null,
      },
    });

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <MemoryRouter initialEntries={["/app"]}>
            <Routes>
              <Route path="/app" element={<DashboardLayout />}>
                <Route index element={<div>Dash Content</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    expect(await screen.findByText("Dash Content")).toBeInTheDocument();
    expect(screen.getByText(/Syncing\.\.\.|Live/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Find Events|Events/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Available Shifts|Shifts/i })).toBeInTheDocument();
  });
});
