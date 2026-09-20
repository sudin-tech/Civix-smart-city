const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

const TOKEN_KEY = "civicos.token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token === null) {
    localStorage.removeItem(TOKEN_KEY);
  } else {
    localStorage.setItem(TOKEN_KEY, token);
  }
}

function describeError(status: number, detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object") {
    const d = detail as { detail?: unknown; message?: unknown };
    if (Array.isArray(d.detail)) {
      const parts = d.detail
        .map((x) => {
          const item = x as { loc?: unknown[]; msg?: unknown };
          const loc = (item.loc ?? []).filter((p) => p !== "body" && p !== "query").join(".");
          const msg = typeof item.msg === "string" ? item.msg : "";
          return loc ? `${loc.replace(/_/g, " ")}: ${msg}` : msg;
        })
        .filter(Boolean);
      if (parts.length > 0) return parts.join(" · ");
    }
    if (typeof d.detail === "string") return d.detail;
    if (typeof d.message === "string") return d.message;
  }
  return `Request failed (${status}).`;
}

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, detail: unknown) {
    super(describeError(status, detail));
    this.status = status;
    this.detail = detail;
  }
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
  formData = false,
): Promise<T> {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (!formData && options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/api/auth/login") && !path.startsWith("/api/auth/register")) {
      setToken(null);
      window.dispatchEvent(new Event("civicos:unauthorized"));
    }
    throw new ApiError(response.status, data);
  }
  return data as T;
}

export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}