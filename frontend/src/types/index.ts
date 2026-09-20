export type Role = "CITIZEN" | "ADMIN" | "TEAM_MEMBER";

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string | null;
  role: Role;
  ward: string | null;
  municipality_id: number | null;
  municipality_name: string | null;
  team_ids: number[];
  is_seed: boolean;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ReportStatus =
  | "REPORTED"
  | "ASSIGNED"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "VERIFIED"
  | "REJECTED"
  | "REASSIGNMENT_REQUESTED"
  | "CANCELLED";

export interface PriorityReason {
  label: string;
  points: number;
}

export interface Photo {
  id: number;
  kind: string;
  url: string;
  content_type: string | null;
  size_bytes: number | null;
  created_at: string | null;
}

export interface StatusHistoryEntry {
  old_status: string | null;
  new_status: string;
  note: string | null;
  changed_by: number | null;
  changed_by_name: string | null;
  created_at: string;
}

export interface CategoryQuestion {
  key: string;
  label: string;
  type: "select" | "radio" | "yes_no" | "text";
  options: string[];
  required: boolean;
}

export interface ReportCategory {
  code: string;
  name: string;
  short_name: string;
  description: string;
  environmental: boolean;
  questions: CategoryQuestion[];
}

export interface ReportSummary {
  id: number;
  category: string;
  subcategory: string | null;
  description: string;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  ward: string | null;
  severity: string | null;
  status: ReportStatus;
  priority_score: number;
  priority_level: PriorityLevel;
  sla_hours: number;
  sla_due_at: string | null;
  sla_overdue: boolean;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  verified_at: string | null;
  reported_by: number;
  reporter_name: string | null;
  assigned_team_id: number | null;
  assigned_team_name: string | null;
  resolution_note: string | null;
  duplicate_of_id: number | null;
  duplicates_count: number;
  distance_km?: number;
  is_seed: boolean;
}

export interface VerificationInfo {
  status: string;
  note: string | null;
  verified_at: string | null;
  citizen_id: number | null;
}

export interface TeamInfo {
  id: number;
  name: string;
  department: string;
  workload: number;
  capacity: number;
  status: string;
}

export interface Recommendation {
  team_id: number | null;
  score: number;
  team_name: string;
  team_workload: string;
  factors: { label: string; points: number; detail: string }[];
}

export interface ReportDetail extends ReportSummary {
  details: Record<string, string>;
  priority_reasons: { label: string; points: number }[];
  photos: Photo[];
  status_history: StatusHistoryEntry[];
  response_started_at: string | null;
  resolved_by_name: string | null;
  verification_status: string;
  verification?: VerificationInfo;
  assigned_team: TeamInfo | null;
  recommendation: Recommendation | null;
  duplicates?: ReportSummary[];
  internal_notes?: string | null;
}

export interface Team {
  id: number;
  name: string;
  department: string;
  supported_categories: string[];
  wards: string[];
  capacity: number;
  status: string;
  workload: number;
  availability: number;
  members: { id: number; full_name: string; email: string; is_lead: boolean }[];
  is_seed: boolean;
}

export interface Alert {
  id: number;
  title: string;
  message: string;
  severity: string;
  category: string;
  latitude: number | null;
  longitude: number | null;
  ward: string | null;
  start_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
  is_seed: boolean;
}

export interface AirQuality {
  aqi: number | null;
  category: string;
  station: string | null;
  pollutants: Record<string, number>;
  source: string;
  sampled_at: string;
  is_demo: boolean;
  location_label?: string;
}

export interface Weather {
  temperature_c: number;
  feels_like_c: number;
  humidity_percent: number;
  precipitation_mm: number;
  wind_speed_kmh: number;
  wind_direction_deg: number;
  weather_code: number;
  is_day: boolean;
  source: string;
  is_demo: boolean;
  sampled_at: string;
}

export interface EnvironmentalSnapshot {
  air_quality: AirQuality;
  weather: Weather;
  alerts: Alert[];
  generated_at: string;
}

export interface DashboardMetrics {
  total_reports: number;
  open_reports: number;
  critical_reports: number;
  resolved_today: number;
  avg_response_seconds: number;
  avg_resolution_seconds: number;
  sla_compliance_percent: number;
  resolution_rate_percent: number;
  verified_reports: number;
}

export interface Hotspot {
  ward: string;
  total: number;
  categories: { category: string; count: number }[];
  latitude: number | null;
  longitude: number | null;
}

export interface TeamPerformance {
  team_id: number;
  team: string;
  department: string;
  total_tasks: number;
  open_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  avg_resolution_seconds: number;
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface WardCount {
  ward: string;
  count: number;
  latitude: number | null;
  longitude: number | null;
}

export interface Notification {
  id: number;
  type: string;
  title: string;
  body: string;
  link: string | null;
  is_read: boolean;
  report_id: number | null;
  created_at: string;
}

export interface Paginated<T> {
  items: T[];
  meta: { page: number; limit: number; total: number; pages: number };
}

export interface ReportFilters {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  priority?: string;
  status?: string;
  ward?: string;
  team_id?: number;
  mine?: boolean;
  scope?: "mine" | "nearby" | "all";
  latitude?: number;
  longitude?: number;
  radius_km?: number;
  sort?: "priority" | "created";
}