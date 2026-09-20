import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { reportsApi } from "@/services/endpoints";
import { useAuth } from "@/app/auth";
import { ErrorState, Spinner } from "@/components/ui/States";
import { ReportMap, type MapMarker } from "@/components/ReportMap";
import { TeamRecommendation, PriorityExplanation } from "@/components/Recommendation";
import { ReportDescription, ReportFacts, ReportHeader, ReportPhotos } from "@/components/ReportDetails";
import { ReportTimeline } from "@/components/ReportTimeline";
import { ReportActions } from "@/features/reports/ReportActions";
import { RouteBack } from "@/components/ui/RouteBack";
import { Copy } from "lucide-react";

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

      {report.duplicate_of_id !== null ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Copy className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span className="font-medium">
            This report is part of incident #<span className="font-mono">{report.duplicate_of_id}</span>.
          </span>
          {user?.role !== "CITIZEN" && (
            <Link
              to={`/admin/reports/${report.duplicate_of_id}`}
              className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-300 hover:bg-amber-100"
            >
              View lead →
            </Link>
          )}
        </div>
      ) : report.duplicates_count > 0 ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-medium">
            <Copy className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            +{report.duplicates_count} similar report{report.duplicates_count === 1 ? "" : "s"} for this incident.
          </p>
          {user?.role === "ADMIN" && (report.duplicates?.length ?? 0) > 0 && (
            <ul className="mt-2 space-y-1">
              {report.duplicates!.map((d) => (
                <li key={d.id}>
                  <Link
                    to={`/admin/reports/${d.id}`}
                    className="text-xs font-semibold text-amber-800 underline decoration-amber-300 hover:text-amber-950"
                  >
                    #{d.id} · {d.description}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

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