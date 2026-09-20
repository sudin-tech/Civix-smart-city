import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { reportsApi } from "@/services/endpoints";
import { ErrorState, Spinner } from "@/components/ui/States";
import { ReportMap, type MapMarker } from "@/components/ReportMap";
import { CATEGORY_LABEL } from "@/utils/format";
import { KTM_CENTER } from "@/utils/geo";

export function AdminMapPage() {
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["reports", { open: true, limit: 100 }],
    queryFn: () => reportsApi.list({ status: "OPEN", limit: 100 }),
  });

  const reports = query.data?.items ?? [];
  const markers: MapMarker[] = reports
    .filter((r) => r.latitude !== null && r.longitude !== null)
    .map((r) => ({
      id: r.id,
      latitude: r.latitude!,
      longitude: r.longitude!,
      priority: r.priority_level,
      onClick: () => navigate(`/admin/reports/${r.id}`),
    }));

  const withLocation = reports.filter((r) => r.latitude !== null && r.longitude !== null);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Incident map</h1>
          <p className="text-sm text-slate-600">
            {withLocation.length} of {reports.length} open incidents pinned. Color = priority.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-red-600" /> Critical</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-amber-500" /> High</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-blue-500" /> Medium</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-slate-400" /> Low</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {query.isLoading ? (
          <div className="h-[70vh]">
            <Spinner label="Loading map…" />
          </div>
        ) : query.isError ? (
          <ErrorState message="Could not load map data." onRetry={() => query.refetch()} />
        ) : (
          <ReportMap height="h-[70vh]" center={KTM_CENTER} zoom={11} markers={markers} locateOnLoad interactive />
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {reports.slice(0, 8).map((r) => (
          <button
            key={r.id}
            onClick={() => navigate(`/admin/reports/${r.id}`)}
            className="card p-3 text-left transition-colors hover:border-brand-300"
          >
            <p className="text-xs font-bold text-slate-900">
              #{r.id} · {(CATEGORY_LABEL[r.category] ?? r.category).split(" & ")[0]}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500">{r.address ?? r.ward}</p>
          </button>
        ))}
      </div>
    </div>
  );
}