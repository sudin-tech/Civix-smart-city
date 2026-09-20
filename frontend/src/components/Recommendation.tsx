import type { Recommendation, ReportDetail } from "@/types";
import { PackageSearch, ThumbsUp } from "lucide-react";

function scoreTone(score: number): string {
  if (score >= 80) return "bg-brand-600 text-white";
  if (score >= 60) return "bg-brand-100 text-brand-800";
  if (score >= 40) return "bg-amber-100 text-amber-800";
  return "bg-slate-100 text-slate-600";
}

export function ScoreRing({ score }: { score: number }) {
  const ramp = score >= 80 ? "#187e4b" : score >= 60 ? "#47bb78" : score >= 40 ? "#d97706" : "#94a3b8";
  const offset = 100 - score;
  return (
    <svg viewBox="0 0 36 36" className="h-12 w-12" aria-label={`Match score ${score}%`}>
      <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e2e8f0" strokeWidth="3.5" />
      <circle
        cx="18"
        cy="18"
        r="15.9"
        fill="none"
        stroke={ramp}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={`${score} ${offset}`}
        transform="rotate(-90 18 18)"
      />
      <text x="18" y="20.5" textAnchor="middle" className="fill-slate-800 text-[8.5px] font-bold">
        {score}
      </text>
    </svg>
  );
}

export function TeamRecommendation({ rec }: { rec: Recommendation | null }) {
  if (!rec) return null;
  return (
    <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4">
      <div className="flex items-center gap-4">
        <ScoreRing score={rec.score} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-700">Recommended team</p>
          <p className="truncate text-lg font-bold text-slate-900">{rec.team_name}</p>
          <p className="text-sm text-slate-600">{rec.team_workload}</p>
        </div>
        <ThumbsUp className="hidden h-6 w-6 text-brand-700 sm:block" aria-hidden="true" />
      </div>
      {rec.factors.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-brand-200/70 pt-3">
          {rec.factors.map((f, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              <span className="w-40 shrink-0 truncate font-medium text-slate-700">{f.label}</span>
              <span className="flex-1 truncate text-xs text-slate-500">{f.detail}</span>
              <span className={`badge ${f.points > 0 ? "bg-brand-100 text-brand-800" : "bg-slate-100 text-slate-500"}`}>
                {f.points > 0 ? `+${f.points}` : f.points}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PriorityExplanation({ report }: { report: ReportDetail }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <PackageSearch className="h-4 w-4 text-brand-700" aria-hidden="true" />
          Priority score
        </p>
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-sm font-bold ${scoreTone(report.priority_score)}`}>
          {report.priority_score} / 100
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        How this score was computed from the report details.
      </p>
      {report.priority_reasons && report.priority_reasons.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {report.priority_reasons.map((reason, i) => (
            <li key={i} className="flex items-center justify-between text-sm">
              <span className="text-slate-700">{reason.label}</span>
              <span className={`badge ${reason.points > 0 ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-500"}`}>
                {reason.points > 0 ? `+${reason.points}` : reason.points}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-500">No contributing factors recorded.</p>
      )}
    </div>
  );
}