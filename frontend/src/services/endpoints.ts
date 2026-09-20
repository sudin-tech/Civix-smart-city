import { api } from "./api";
import type {
  Alert,
  AirQuality,
  AuthResponse,
  CategoryCount,
  DashboardMetrics,
  EnvironmentalSnapshot,
  Hotspot,
  Notification,
  Paginated,
  ReportCategory,
  ReportDetail,
  Recommendation,
  ReportFilters,
  ReportSummary,
  Team,
  TeamPerformance,
  User,
  WardCount,
  Weather,
} from "@/types";

// ------------------------------------------------------------------ auth
export const authApi = {
  register: (payload: { email: string; password: string; full_name: string; ward?: string; phone?: string }) =>
    api<AuthResponse>("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    api<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  me: () => api<User>("/api/auth/me"),
  notifications: (unreadOnly = false) =>
    api<Notification[]>(`/api/users/me/notifications${unreadOnly ? "?unread_only=true" : ""}`),
  unreadCount: () => api<number>("/api/users/me/notifications/unread-count"),
  markRead: (id: number) =>
    api<{ message: string }>(`/api/users/me/notifications/${id}/read`, { method: "POST" }),
};

// ------------------------------------------------------------------ reports
function reportQuery(filters: ReportFilters = {}): string {
  const params = new URLSearchParams();
  const entries = Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== "");
  for (const [k, v] of entries) params.set(k, String(v));
  const qs = params.toString();
  return qs ? `/api/reports?${qs}` : "/api/reports";
}

export const reportsApi = {
  categories: () => api<ReportCategory[]>("/api/reports/categories"),
  wardFor: (latitude: number, longitude: number) =>
    api<{ ward: string; source: string }>(`/api/geo/ward?latitude=${latitude}&longitude=${longitude}`),
  list: (filters: ReportFilters = {}) => api<Paginated<ReportSummary>>(reportQuery(filters)),
  detail: (id: number) => api<ReportDetail>(`/api/reports/${id}`),
  recommendation: (id: number) =>
    api<{ recommendation: Recommendation | null }>(`/api/reports/${id}/recommendation`),
  create: (payload: unknown) =>
    api<ReportDetail>("/api/reports", { method: "POST", body: JSON.stringify(payload) }),
  uploadPhoto: (id: number, file: File, kind: string) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    return api<ReportDetail>(`/api/reports/${id}/photos`, { method: "POST", body: fd }, true);
  },
  assign: (id: number, teamId: number, note?: string) =>
    api<ReportDetail>(`/api/reports/${id}/assign`, {
      method: "POST",
      body: JSON.stringify({ team_id: teamId, note }),
    }),
  changeStatus: (id: number, newStatus: string, opts: { note?: string; resolution_note?: string } = {}) =>
    api<ReportDetail>(`/api/reports/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ new_status: newStatus, ...opts }),
    }),
  verify: (id: number, approved: boolean, note?: string) =>
    api<ReportDetail>(`/api/reports/${id}/verify`, {
      method: "POST",
      body: JSON.stringify({ approved, note }),
    }),
  addInternalNote: (id: number, note: string) =>
    api<{ message: string }>(`/api/reports/${id}/internal-notes`, {
      method: "PATCH",
      body: JSON.stringify({ note }),
    }),
};

// ------------------------------------------------------------------ teams
export const teamsApi = {
  list: () => api<Team[]>("/api/teams"),
  my: () => api<Team[]>("/api/teams/my"),
  tasks: (teamId: number) => api<ReportSummary[]>(`/api/teams/${teamId}/tasks`),
};

// ------------------------------------------------------------------ dashboard
export const dashboardApi = {
  metrics: () => api<DashboardMetrics>("/api/dashboard/metrics"),
  recentReports: (limit = 8) => api<ReportSummary[]>(`/api/dashboard/recent-reports?limit=${limit}`),
  hotspots: () => api<Hotspot[]>("/api/dashboard/hotspots"),
  teamPerformance: () => api<TeamPerformance[]>("/api/dashboard/team-performance"),
  categories: () => api<CategoryCount[]>("/api/dashboard/category-breakdown"),
  wards: () => api<WardCount[]>("/api/dashboard/ward-breakdown"),
  impact: () =>
    api<{ note: string; operational: Record<string, number>; estimates: Record<string, number> }>(
      "/api/dashboard/environmental-impact",
    ),
};

// ------------------------------------------------------------------ environmental
export const environmentalApi = {
  alerts: (current = true) => api<Alert[]>(`/api/alerts?current=${current}`),
  createAlert: (payload: unknown) => api<Alert>("/api/alerts", { method: "POST", body: JSON.stringify(payload) }),
  toggleAlert: (id: number, isActive: boolean) =>
    api<Alert>(`/api/alerts/${id}?is_active=${isActive}`, { method: "PATCH" }),
  deleteAlert: (id: number) =>
    api<{ message: string }>(`/api/alerts/${id}`, { method: "DELETE" }),
  snapshot: (lat?: number, lng?: number) => {
    const params = new URLSearchParams();
    if (lat !== undefined) params.set("latitude", String(lat));
    if (lng !== undefined) params.set("longitude", String(lng));
    return api<EnvironmentalSnapshot>(`/api/dashboard/environmental-snapshot?${params.toString()}`);
  },
  airQuality: () => api<AirQuality>("/api/air-quality"),
  weather: () => api<Weather>("/api/weather"),
};