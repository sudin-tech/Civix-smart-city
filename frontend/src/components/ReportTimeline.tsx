import { formatDateTime, slugToLabel } from "@/utils/format";
import type { StatusHistoryEntry } from "@/types";
import { CheckCircle2, MapPin } from "lucide-react";

const STEP_TONES: Record<string, string> = {
  REPORTED: "bg-slate-100 text-slate-600",
  ASSIGNED: "bg-indigo-100 text-indigo-700",
  ACCEPTED: "bg-cyan-100 text-cyan-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  RESOLVED: "bg-emerald-100 text-emerald-700",
  VERIFIED: "bg-green-100 text-green-800",
  REASSIGNMENT_REQUESTED: "bg-orange-100 text-orange-700",
  REJECTED: "bg-rose-100 text-rose-700",
  CANCELLED: "bg-slate-200 text-slate-600",
};

export function ReportTimeline({
  history,
  address,
}: {
  history: StatusHistoryEntry[];
  address?: string | null;
}) {
  const ordered = [...history].reverse();
  return (
    <ol className="relative">
      <span className="absolute bottom-5 left-4 top-5 w-px bg-slate-200" aria-hidden="true" />
      {address && (
        <li className="relative z-10 flex items-start gap-3 pb-5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-800 ring-4 ring-white">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-sm font-semibold text-slate-900">Location recorded</p>
            <p className="mt-0.5 text-xs text-slate-500">{address}</p>
          </div>
        </li>
      )}
      {ordered.map((h) => (
        <li key={`${h.created_at}-${h.new_status}`} className="relative z-10 flex items-start gap-3 pb-5 last:pb-0">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${
              STEP_TONES[h.new_status] ?? "bg-slate-100 text-slate-600"
            }`}
          >
            {h.new_status === "VERIFIED" ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <span className="text-[9px] font-extrabold uppercase leading-none tracking-tight">
                {h.new_status === "REPORTED" ? "1" : h.new_status === "ASSIGNED" ? "2" : ""}
              </span>
            )}
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-sm font-semibold text-slate-900">
              {h.old_status ? `${slugToLabel(h.old_status)} → ${slugToLabel(h.new_status)}` : slugToLabel(h.new_status)}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">{h.note || "No note provided."}</p>
            <p className="mt-0.5 text-xs text-slate-400">
              {h.changed_by_name ? `${h.changed_by_name} · ` : ""}
              {formatDateTime(h.created_at)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}