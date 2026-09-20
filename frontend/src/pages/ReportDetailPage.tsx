import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { reportsApi } from "@/services/endpoints";
import { useAuth } from "@/app/auth";
import { ErrorState, Spinner } from "@/components/ui/States";
import { ReportMap, type MapMarker } from "@/components/ReportMap";
import { TeamRecommendation, PriorityExplanation } from "@/components/Recommendation";
import { ReportDescription, ReportFacts, ReportHeader, ReportPhotos } from "@/components/ReportDetails";
import { ReportTimeline } from "@/components/ReportTimeline";
import { ReportActions } from "@/features/reports/ReportActions";
import { RouteBack } from "@/components/ui/RouteBack";

export function ReportDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const reportId = Number(id);

  const query = useQuery({
    queryKey: ["report", reportId],
    queryFn: () => reportsApi.detail(reportId),
    enabled: Number.isFinite(reportId),
  });

  if (query.isLoading) return <Spinner label="Loading incident…" />;
  if (query.isError) {
    return (
      <ErrorState
        message={query.error instanceof Error ? query.error.message : "Could not load this report."}
        onRetry={() => query.refetch()}
      />
    );
  }
  const report = query.data;
  if (!report) return null;
  const backPath = user?.role === "ADMIN" ? "/admin/reports" : user?.role === "TEAM_MEMBER" ? "/team" : "/citizen/reports";

  const marker: MapMarker[] =
    report.latitude !== null && report.longitude !== null
      ? [{ id: report.id, latitude: report.latitude, longitude: report.longitude, priority: report.priority_level }]
      : [];

  return (
    <div>
      <RouteBack to={backPath} label="Back to reports" />
      <ReportHeader
        report={report}
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/admin")}
              className="btn-secondary"
            >
              Dashboard
            </button>
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <ReportDescription report={report} />
          <div className="card overflow-hidden p-0">
            {report.latitude !== null && report.longitude !== null ? (
              <ReportMap height="h-72" center={[report.longitude, report.latitude]} zoom={13} markers={marker} />
            ) : (
              <div className="flex h-48 items-center justify-center bg-slate-50 text-sm text-slate-500">
                No location recorded for this report.
              </div>
            )}
          </div>
          <ReportPhotos report={report} />
          <div className="card p-5">
            <p className="mb-4 text-xs font-bold uppercase tracking-wide text-slate-500">Timeline</p>
            <ReportTimeline history={report.status_history} address={report.address ?? report.ward} />
          </div>
        </div>

        <div className="space-y-5">
          {user && <ReportActions report={report} user={user} />}
          <ReportFacts report={report} />
          <PriorityExplanation report={report} />
          {user?.role !== "CITIZEN" && report.recommendation && (
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Team suggestion</p>
              <TeamRecommendation rec={report.recommendation} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}