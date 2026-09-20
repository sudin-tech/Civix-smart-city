import type { PriorityLevel, ReportStatus } from "@/types";
import { PRIORITY_DOT, PRIORITY_STYLES, STATUS_LABEL, STATUS_STYLES, VERIFICATION_LABEL, formatSlaRemaining } from "@/utils/format";

export function StatusBadge({ status }: { status: ReportStatus }) {
  const label = STATUS_LABEL[status] ?? status;
  return (
    <span className={`badge w-40 justify-center ring-1 ${STATUS_STYLES[status] ?? STATUS_STYLES.REPORTED}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      <span className="min-w-0 truncate" title={label}>
        {label}
      </span>
    </span>
  );
}

export function PriorityBadge({ level, score }: { level: PriorityLevel; score?: number | null }) {
  const label = level.charAt(0) + level.slice(1).toLowerCase();
  return (
    <span className={`badge w-40 ring-1 ${PRIORITY_STYLES[level] ?? PRIORITY_STYLES.LOW}`}>
      <span className="flex-1" aria-hidden="true" />
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${PRIORITY_DOT[level] ?? "bg-slate-400"}`}
          aria-hidden="true"
        />
        <span className="truncate" title={label}>
          {label}
        </span>
      </span>
      <span className="flex-1 text-right tabular-nums">{score != null ? score : ""}</span>
    </span>
  );
}

export function SlaBadge({ dueAt, overdue }: { dueAt: string | null; overdue: boolean }) {
  if (!dueAt) return <span className="badge w-40 justify-center bg-slate-100 text-slate-600">No SLA</span>;
  const tone = overdue
    ? "bg-red-100 text-red-800"
    : "bg-emerald-50 text-emerald-800";
  return (
    <span className={`badge w-40 justify-center ${tone}`}>
      <span className="min-w-0 truncate" title={formatSlaRemaining(dueAt, overdue)}>
        {formatSlaRemaining(dueAt, overdue)}
      </span>
    </span>
  );
}

export function VerificationBadge({ status }: { status: string }) {
  const tones: Record<string, string> = {
    PENDING: "bg-slate-100 text-slate-600",
    VERIFIED: "bg-green-100 text-green-800",
    DISPUTED: "bg-orange-100 text-orange-800",
  };
  return (
    <span className={`badge ${tones[status] ?? tones.PENDING}`}>
      {VERIFICATION_LABEL[status] ?? status}
    </span>
  );
}

export function AlertSeverityBadge({ severity }: { severity: string }) {
  const tones: Record<string, string> = {
    INFO: "bg-slate-100 text-slate-600",
    LOW: "bg-blue-100 text-blue-800",
    MEDIUM: "bg-amber-100 text-amber-800",
    HIGH: "bg-orange-100 text-orange-800",
    CRITICAL: "bg-red-100 text-red-800",
    ADVISORY: "bg-blue-100 text-blue-800",
    WARNING: "bg-amber-100 text-amber-800",
  };
  return <span className={`badge ${tones[severity] ?? tones.ADVISORY}`}>{severity}</span>;
}