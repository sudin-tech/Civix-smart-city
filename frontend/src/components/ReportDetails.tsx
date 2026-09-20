import type { ReportDetail } from "@/types";
import { PhotoGallery } from "@/components/Photos";
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  VerificationBadge,
} from "@/components/Badges";
import { fromNow } from "@/utils/format";
import { categoryGuess } from "@/utils/categories";

export function ReportFacts({ report }: { report: ReportDetail }) {
  const facts: Record<string, React.ReactNode> = {
    "Report ID": <span className="font-mono">#{report.id}</span>,
    Category: categoryGuess(report.category),
    Subcategory: report.subcategory ?? "—",
    Reported: fromNow(report.created_at),
    "Updated": fromNow(report.updated_at),
    Ward: report.ward ?? "—",
    Address: report.address ?? "—",
    Coordinates: report.latitude && report.longitude
      ? `${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`
      : "—",
    "Assigned to": report.assigned_team_name ?? "Unassigned",
    Severity: report.severity ?? "—",
  };

  return (
    <div className="card p-5">
      <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">At a glance</p>
      <dl className="divide-y divide-slate-100">
        {Object.entries(facts).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 py-2">
            <dt className="text-sm text-slate-500">{k}</dt>
            <dd className="text-right text-sm font-semibold text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ReportHeader({
  report,
  actions,
}: {
  report: ReportDetail;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-slate-400">#{report.id}</span>
          <PriorityBadge level={report.priority_level} score={report.priority_score} />
          <StatusBadge status={report.status} />
          {report.verification_status && <VerificationBadge status={report.verification_status} />}
          <SlaBadge dueAt={report.sla_due_at} overdue={report.sla_overdue} />
        </div>
        <h1 className="truncate page-title">
          {categoryGuess(report.category)}
          {report.subcategory && <span className="text-slate-400"> · {report.subcategory.replaceAll("_", " ")}</span>}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{report.ward ?? "Unknown ward"}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ReportDescription({ report }: { report: ReportDetail }) {
  return (
    <div className="card p-5">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Description</p>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
        {report.description || "No description provided."}
      </p>
      {Object.keys(report.details ?? {}).length > 0 && (
        <div className="mt-4 rounded-lg bg-slate-50 p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Structured details</p>
          <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {Object.entries(report.details ?? {}).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-sm">
                <dt className="text-slate-500">{k.replaceAll("_", " ")}</dt>
                <dd className="text-right font-semibold text-slate-800">{String(v)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

export function ReportPhotos({ report }: { report: ReportDetail }) {
  return (
    <div className="card p-5">
      <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Evidence photos</p>
      <PhotoGallery photos={report.photos ?? []} />
    </div>
  );
}