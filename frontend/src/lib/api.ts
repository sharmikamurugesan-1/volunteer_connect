import axios, { AxiosError } from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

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
  const method = (config.method || "get").toLowerCase();
  if (["post", "put", "patch", "delete"].includes(method)) {
    let token = getCookie("csrftoken");
    if (!token && !config.url?.includes("/auth/csrf/")) {
      await api.get("/auth/csrf/");
      token = getCookie("csrftoken");
    }
    if (token) {
      config.headers["X-CSRFToken"] = token;
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ error?: { code?: string; message?: string } }>) => {
    if (error.response?.status === 401) {
      window.dispatchEvent(new CustomEvent("vc:session-expired"));
    }
    return Promise.reject(error);
  }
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
