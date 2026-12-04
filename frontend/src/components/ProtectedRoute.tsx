import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/types/domain";
import { LoadingState, PermissionDeniedState } from "@/components/StatusStates";

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div data-theme="app-dark" className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] p-8">
        <LoadingState label="Verifying authenticated session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div data-theme="app-dark" className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] p-8">
        <PermissionDeniedState requiredRoles={allowedRoles} currentRole={user.role} homePath={user.redirect_portal} />
      </div>
    );
  }

  return <>{children}</>;
}
