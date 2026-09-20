import { Outlet, Navigate, useLocation } from "react-router-dom";
import { requireRole, useAuth } from "./auth";
import type { Role } from "@/types";

export const DASHBOARD_BY_ROLE: Record<Role, string> = {
  CITIZEN: "/citizen",
  ADMIN: "/admin",
  TEAM_MEMBER: "/team",
};

export function RequireAuth() {
  const { user, isLoading, token } = useAuth();
  const location = useLocation();

  if (isLoading && token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-700 border-t-transparent" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return <Outlet />;
}

export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth();
  if (!requireRole(user, roles)) {
    return <Navigate to={user ? DASHBOARD_BY_ROLE[user.role] : "/login"} replace />;
  }
  return <Outlet />;
}

export function RoleHome() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={DASHBOARD_BY_ROLE[user.role]} replace />;
}