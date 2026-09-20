import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return dayjs(value).format("MMM D, YYYY");
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return "—";
  return dayjs(value).format("h:mm A");
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return dayjs(value).format("MMM D, YYYY h:mm A");
}

export function fromNow(value: string | null | undefined): string {
  if (!value) return "—";
  return dayjs(value).fromNow();
}

export function formatSeconds(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return "—";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);
  if (hours >= 48) {
    return `${Math.round((totalSeconds / 3600 / 24) * 10) / 10} days`;
  }
  if (hours >= 1) {
    return `${hours}h ${minutes}m`;
  }
  return `${Math.max(1, minutes)}m`;
}

export function formatSlaRemaining(dueAt: string | null, overdue: boolean): string {
  if (!dueAt) return "No SLA";
  if (overdue || dayjs(dueAt).isBefore(dayjs())) {
    return `Overdue by ${dayjs(dueAt).fromNow(true)}`;
  }
  const mins = Math.round(dayjs(dueAt).diff(dayjs()) / 60000);
  if (mins < 60) {
    return `${mins}m remaining`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m remaining`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h remaining`;
}

export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function slugToLabel(value: string): string {
  return value
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

export const PRIORITY_STYLES: Record<string, string> = {
  CRITICAL: "bg-red-100 text-red-800 ring-red-600/20",
  HIGH: "bg-amber-100 text-amber-800 ring-amber-600/20",
  MEDIUM: "bg-blue-100 text-blue-800 ring-blue-600/20",
  LOW: "bg-slate-100 text-slate-700 ring-slate-500/20",
};

export const PRIORITY_DOT: Record<string, string> = {
  CRITICAL: "bg-red-600",
  HIGH: "bg-amber-500",
  MEDIUM: "bg-blue-500",
  LOW: "bg-slate-400",
};

export const STATUS_STYLES: Record<string, string> = {
  REPORTED: "bg-slate-100 text-slate-700 ring-slate-500/20",
  ASSIGNED: "bg-indigo-100 text-indigo-800 ring-indigo-600/20",
  ACCEPTED: "bg-cyan-100 text-cyan-800 ring-cyan-600/20",
  IN_PROGRESS: "bg-blue-100 text-blue-800 ring-blue-600/20",
  RESOLVED: "bg-emerald-100 text-emerald-800 ring-emerald-600/20",
  VERIFIED: "bg-green-100 text-green-800 ring-green-600/20",
  REASSIGNMENT_REQUESTED: "bg-orange-100 text-orange-800 ring-orange-600/20",
  REJECTED: "bg-rose-100 text-rose-800 ring-rose-600/20",
  CANCELLED: "bg-slate-200 text-slate-600 ring-slate-400/20",
};

export const STATUS_LABEL: Record<string, string> = {
  REPORTED: "Reported",
  ASSIGNED: "Assigned",
  ACCEPTED: "Accepted",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  VERIFIED: "Verified",
  REASSIGNMENT_REQUESTED: "Reassignment requested",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const CATEGORY_LABEL: Record<string, string> = {
  WASTE: "Waste & Illegal Dumping",
  WATER_DRAINAGE: "Water & Drainage",
  AIR_POLLUTION: "Air Pollution",
  GREEN_SPACE: "Green Space & Nature",
  ENVIRONMENTAL_HAZARD: "Environmental Hazard",
  ROAD_OBSTRUCTION: "Road Obstruction",
  PUBLIC_INFRASTRUCTURE: "Public Infrastructure",
  OTHER: "Other",
};

export const VERIFICATION_LABEL: Record<string, string> = {
  PENDING: "Awaiting citizen verification",
  VERIFIED: "Verified by citizen",
  DISPUTED: "Disputed by citizen",
};

export const WEATHER_CODES: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Dense drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  80: "Light showers",
  81: "Showers",
  82: "Violent showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Thunderstorm with heavy hail",
};

export function weatherCodeLabel(code: number): string {
  return WEATHER_CODES[code] ?? "Unknown conditions";
}