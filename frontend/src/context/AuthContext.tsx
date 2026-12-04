import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ensureCsrfCookie } from "@/lib/api";
import type { User, VolunteerProfile } from "@/types/domain";

interface AuthContextValue {
  user: User | null;
  volunteerProfile: VolunteerProfile | null;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [volunteerProfile, setVolunteerProfile] = useState<VolunteerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get<{ user: User; volunteer_profile: VolunteerProfile | null }>("/auth/me/");
      setUser(res.data.user);
      setVolunteerProfile(res.data.volunteer_profile);
    } catch {
      setUser(null);
      setVolunteerProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    ensureCsrfCookie().finally(() => {
      refreshUser();
    });

    const onExpired = () => {
      setUser((prev) => {
        if (prev) {
          toast.error("Your session has expired. Please sign in again.");
        }
        return null;
      });
      setVolunteerProfile(null);
    };
    window.addEventListener("vc:session-expired", onExpired);
    return () => window.removeEventListener("vc:session-expired", onExpired);
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    await ensureCsrfCookie();
    const res = await api.post<{ user: User }>("/auth/login/", { email, password });
    setUser(res.data.user);
    await refreshUser();
    return res.data.user;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout/");
    } finally {
      setUser(null);
      setVolunteerProfile(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, volunteerProfile, isLoading, refreshUser, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
