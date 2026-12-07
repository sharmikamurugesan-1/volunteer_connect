import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, getActivePortalRole } from "@/lib/api";
import type { User, UserRole, VolunteerProfile } from "@/types/domain";

const FALLBACK_USERS: Record<UserRole, User> = {
  ADMINISTRATOR: {
    id: "admin-1",
    user_code: "USR-0001",
    username: "admin_vikram",
    email: "admin@volunteerconnect.local",
    full_name: "Vikram Rao",
    role: "ADMINISTRATOR",
    approval_status: "APPROVED",
    is_active: true,
    redirect_portal: "/",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  ORGANIZER: {
    id: "org-1",
    user_code: "USR-0002",
    username: "org_arjun",
    email: "organizer1@volunteerconnect.local",
    full_name: "Arjun Mehta",
    role: "ORGANIZER",
    approval_status: "APPROVED",
    is_active: true,
    redirect_portal: "/",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  ZONE_LEAD: {
    id: "zl-1",
    user_code: "USR-0003",
    username: "zl_priya",
    email: "zonelead1@volunteerconnect.local",
    full_name: "Priya Sharma",
    role: "ZONE_LEAD",
    approval_status: "APPROVED",
    is_active: true,
    redirect_portal: "/",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  VOLUNTEER: {
    id: "vol-1",
    user_code: "USR-0004",
    username: "vol_maya",
    email: "volunteer1@volunteerconnect.local",
    full_name: "Maya Nair",
    role: "VOLUNTEER",
    approval_status: "APPROVED",
    is_active: true,
    redirect_portal: "/",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
};

interface AuthContextValue {
  user: User | null;
  volunteerProfile: VolunteerProfile | null;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  switchRole: (role: UserRole) => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const initialRole = (getActivePortalRole() as UserRole) || "ADMINISTRATOR";
  const [user, setUser] = useState<User | null>(FALLBACK_USERS[initialRole] ?? FALLBACK_USERS.ADMINISTRATOR);
  const [volunteerProfile, setVolunteerProfile] = useState<VolunteerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get<{ user: User; volunteer_profile: VolunteerProfile | null }>("/auth/me/");
      if (res.data?.user) {
        setUser(res.data.user);
        setVolunteerProfile(res.data.volunteer_profile ?? null);
      }
    } catch {
      const activeRole = (getActivePortalRole() as UserRole) || "ADMINISTRATOR";
      setUser(FALLBACK_USERS[activeRole] ?? FALLBACK_USERS.ADMINISTRATOR);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const switchRole = async (role: UserRole) => {
    try {
      localStorage.setItem("vc_active_role", role);
    } catch {
      // ignore storage errors
    }
    setUser(FALLBACK_USERS[role] ?? FALLBACK_USERS.ADMINISTRATOR);
    await refreshUser();
    await queryClient.invalidateQueries();
  };

  const login = async (email: string, password: string) => {
    const res = await api.post<{ user: User }>("/auth/login/", { email, password });
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    await switchRole("ADMINISTRATOR");
  };

  return (
    <AuthContext.Provider value={{ user, volunteerProfile, isLoading, refreshUser, switchRole, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
