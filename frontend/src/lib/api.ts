import axios, { AxiosError } from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export function getActivePortalRole(): string {
  try {
    return localStorage.getItem("vc_active_role") || "ADMINISTRATOR";
  } catch {
    return "ADMINISTRATOR";
  }
}

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^|;\\s*)(${name})=([^;]*)`));
  return match ? decodeURIComponent(match[3]) : null;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export async function ensureCsrfCookie(): Promise<void> {
  if (!getCookie("csrftoken")) {
    await api.get("/auth/csrf/");
  }
}

api.interceptors.request.use(async (config) => {
  config.headers["X-Demo-Role"] = getActivePortalRole();
  const method = (config.method || "get").toLowerCase();
  if (["post", "put", "patch", "delete"].includes(method)) {
    let token = getCookie("csrftoken");
    if (!token && !config.url?.includes("/auth/csrf/")) {
      try {
        await api.get("/auth/csrf/");
        token = getCookie("csrftoken");
      } catch {
        // DemoRoleAuthentication does not require CSRF when X-Demo-Role is sent
      }
    }
    if (token) {
      config.headers["X-CSRFToken"] = token;
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ error?: { code?: string; message?: string } }>) => Promise.reject(error)
);

export function extractApiError(error: unknown, fallback = "An unexpected error occurred."): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string }; detail?: string } | undefined;
    if (data?.error?.message) return data.error.message;
    if (data?.detail) return data.detail;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
