import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { reportsApi } from "@/services/endpoints";
import { ErrorState, Spinner } from "@/components/ui/States";
import { ReportMap, type MapMarker } from "@/components/ReportMap";
import { KTM_CENTER } from "@/utils/geo";

export function TeamMapPage() {
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["team-map"],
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
      label: r.priority_level[0],
      onClick: () => navigate(`/team/tasks/${r.id}`),
    }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Field map</h1>
          <p className="text-sm text-slate-600">All open incidents city-wide. Tap a pin to open it.</p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-red-600" /> Critical</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-amber-500" /> High</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-blue-500" /> Medium</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-slate-500" /> Low</span>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {query.isLoading ? (
          <Spinner label="Loading map…" />
        ) : query.isError ? (
          <ErrorState message="Could not load the map." onRetry={() => query.refetch()} />
        ) : (
          <ReportMap height="h-[70vh]" center={KTM_CENTER} zoom={11} markers={markers} locateOnLoad interactive />
        )}
      </div>
    </div>
  );
}