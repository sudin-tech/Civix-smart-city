import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/endpoints";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { Link } from "react-router-dom";
import { ClipboardList, Filter } from "lucide-react";
import { fromNow } from "@/utils/format";

const STATUS_PILLS = [
  { value: "", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "REPORTED", label: "Reported" },
  { value: "ASSIGNED", label: "Assigned" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "VERIFIED", label: "Verified" },
];

export function MyReportsPage() {
  const [status, setStatus] = useState("");
  const query = useQuery({
    queryKey: ["reports", { mine: true, status }],
    queryFn: () => reportsApi.list({ mine: true, limit: 50, status: status || undefined }),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">My reports</h1>
          <p className="text-sm text-slate-600">Everything you've reported, in one place.</p>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          <Filter className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          {STATUS_PILLS.map((s) => (
            <button
              key={s.value}
              onClick={() => setStatus(s.value)}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                status === s.value
                  ? "border-brand-700 bg-brand-700 text-white"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {query.isLoading ? (
        <Spinner label="Loading reports…" />
      ) : query.isError ? (
        <ErrorState message="Could not load reports." onRetry={() => query.refetch()} />
      ) : (query.data?.items?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
          title="No reports yet"
          body="When you report a problem near you, it will show up here with live status."
          action={<Link to="/citizen/new" className="btn-primary">Report a problem</Link>}
        />
      ) : (
        <div className="stagger grid gap-3">
          {query.data!.items.map((r) => (
            <Link
              key={r.id}
              to={`/citizen/reports/${r.id}`}
              className="group flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">#{r.id}</span>
                  <p className="truncate font-bold text-slate-900 group-hover:text-brand-700">
                    {r.category.replaceAll("_", " ")}
                  </p>
                </div>
                <p className="mt-0.5 truncate text-sm text-slate-600">
                  {r.description || (r.address ?? "No description")}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {r.ward ?? "Unknown ward"} · {fromNow(r.created_at)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <PriorityBadge level={r.priority_level} score={r.priority_score} />
                <StatusBadge status={r.status} />
                {r.duplicate_of_id !== null ? (
                  <span className="badge bg-amber-100 text-amber-800">
                    Part of #{r.duplicate_of_id}
                  </span>
                ) : r.duplicates_count > 0 ? (
                  <span className="badge bg-amber-100 text-amber-800">
                    +{r.duplicates_count} similar
                  </span>
                ) : null}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}