import { Link } from "react-router-dom";
import type { ReportSummary } from "@/types";
import { fromNow } from "@/utils/format";
import { PriorityBadge, SlaBadge, StatusBadge } from "./Badges";
import { categoryGuess } from "@/utils/categories";
import { MapPin } from "lucide-react";

export function ReportTable({
  reports,
  linkPrefix,
  showWard = false,
}: {
  reports: ReportSummary[];
  linkPrefix: string;
  showWard?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">ID</th>
            <th className="px-4 py-3">Incident</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Status</th>
            {showWard && <th className="hidden px-4 py-3 md:table-cell">Ward</th>}
            <th className="hidden px-4 py-3 sm:table-cell">SLA</th>
            <th className="px-4 py-3">Age</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {reports.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50/60">
              <td className="px-4 py-3 font-mono text-xs text-slate-400">#{r.id}</td>
              <td className="max-w-xs px-4 py-3">
                <Link to={`${linkPrefix}/${r.id}`} className="block">
                  <p className="truncate font-semibold text-slate-900 hover:text-brand-700">
                    {categoryGuess(r.category)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {r.address ?? r.ward ?? "Location pending"}
                  </p>
                </Link>
              </td>
              <td className="px-4 py-3">
                <PriorityBadge level={r.priority_level} score={r.priority_score} />
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={r.status} />
              </td>
              {showWard && <td className="hidden px-4 py-3 md:table-cell">{r.ward ?? "—"}</td>}
              <td className="hidden px-4 py-3 sm:table-cell">
                <SlaBadge dueAt={r.sla_due_at} overdue={r.sla_overdue} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{fromNow(r.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}