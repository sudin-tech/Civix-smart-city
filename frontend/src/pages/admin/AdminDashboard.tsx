import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { dashboardApi } from "@/services/endpoints";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import { Spinner, ErrorState } from "@/components/ui/States";
import { EnvironmentalLeaves } from "@/components/EnvironmentalSnapshot";
import { ReportMap, type MapMarker } from "@/components/ReportMap";
import { formatSeconds } from "@/utils/format";
import { KTM_CENTER } from "@/utils/geo";
import { AlertTriangle, CheckCircle2, ClipboardList, Gauge, TrendingUp, Users2 } from "lucide-react";

export function AdminDashboard() {
  const metrics = useQuery({ queryKey: ["dashboard", "metrics"], queryFn: dashboardApi.metrics });
  const recent = useQuery({ queryKey: ["dashboard", "recent"], queryFn: () => dashboardApi.recentReports(8) });
  const hotspots = useQuery({ queryKey: ["dashboard", "hotspots"], queryFn: dashboardApi.hotspots });

  const markers: MapMarker[] = (recent.data ?? [])
    .filter((r) => r.latitude !== null && r.longitude !== null)
    .map((r) => ({
      id: r.id,
      latitude: r.latitude!,
      longitude: r.longitude!,
      priority: r.priority_level,
      onClick: () => {
        window.history.pushState(null, "", `/admin/reports/${r.id}`);
        window.dispatchEvent(new PopStateEvent("popstate"));
      },
    }));

  const m = metrics.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Operations overview</h1>
          <p className="text-sm text-slate-600">Live health of environmental response across the city.</p>
        </div>
        <Link to="/admin/reports" className="btn-primary">
          <ClipboardList className="h-4 w-4" aria-hidden="true" />
          Open incident queue
        </Link>
      </div>

      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open reports" value={m?.open_reports ?? "—"} hint={`${m?.total_reports ?? "—"} total`} icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />} tone="warn" />
        <StatCard label="Critical" value={m?.critical_reports ?? "—"} hint="Require immediate action" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />} tone="danger" />
        <StatCard label="SLA compliance" value={m ? `${Math.round(m.sla_compliance_percent)}%` : "—"} hint={`${m?.sla_compliance_percent ?? 0}% overall`} icon={<Gauge className="h-5 w-5" aria-hidden="true" />} tone="success" />
        <StatCard label="Verified closed" value={m?.verified_reports ?? "—"} hint="Confirmed by citizens" icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Avg response"
          value={m ? formatSeconds(m.avg_response_seconds) : "—"}
          hint="To assignment"
          icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
        />
        <StatCard label="Resolved today" value={m?.resolved_today ?? "—"} hint="Reports resolved ≥ 1 day" icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />} />
      </div>

      <EnvironmentalLeaves />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Recent incidents</h2>
              <p className="text-sm text-slate-600">Latest reports across the city.</p>
            </div>
            <Link to="/admin/reports" className="text-sm font-bold text-brand-700 hover:text-brand-800">
              View all →
            </Link>
          </div>
          {recent.isLoading ? (
            <Spinner label="Loading…" />
          ) : recent.isError ? (
            <ErrorState message="Could not load recent reports." onRetry={() => recent.refetch()} />
          ) : (
            <ul className="stagger divide-y divide-slate-100 px-5">
              {recent.data!.map((r) => (
                <li key={r.id}>
                  <Link
                    to={`/admin/reports/${r.id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        #{r.id} · {r.category.replaceAll("_", " ")}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {r.priority_level} priority · {r.priority_score}/100
                      </p>
                    </div>
                    <span className="badge bg-slate-100 text-slate-700">{r.ward ?? "—"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Field map</h2>
              <p className="text-sm text-slate-600">Click a pin to open the incident.</p>
            </div>
            <Link to="/admin/map" className="text-sm font-bold text-brand-700 hover:text-brand-800">
              Full map →
            </Link>
          </div>
          <div className="h-80">
            <ReportMap height="h-80" center={KTM_CENTER} zoom={11} markers={markers} />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Hotspots by ward"
          subtitle="Repeat-offender wards, with leading categories."
          action={
            <Link to="/admin/analytics" className="text-sm font-bold text-brand-700 hover:text-brand-800">
              Analytics →
            </Link>
          }
        />
        {hotspots.isLoading ? (
          <Spinner label="Loading hotspots…" />
        ) : hotspots.isError ? (
          <ErrorState message="Could not load hotspot data." onRetry={() => hotspots.refetch()} />
        ) : (hotspots.data?.length ?? 0) === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No hotspot data yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hotspots.data!.slice(0, 6).map((h) => (
              <div key={h.ward} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900">{h.ward}</p>
                  <span className="badge bg-brand-100 text-brand-800">{h.total} reports</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {h.categories.slice(0, 3).map((c) => (
                    <span key={c.category} className="badge bg-white text-slate-600 ring-1 ring-slate-200">
                      {c.category.replaceAll("_", " ")} · {c.count}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Link to="/admin/teams" className="card flex items-center gap-4 p-4 transition-colors hover:border-brand-300">
          <div className="rounded-lg bg-brand-50 p-2.5 text-brand-700">
            <Users2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Field team load</p>
            <p className="text-xs text-slate-500">Workload, capacity &amp; performance →</p>
          </div>
        </Link>
        <Link to="/admin/alerts" className="card flex items-center gap-4 p-4 transition-colors hover:border-brand-300">
          <div className="rounded-lg bg-brand-50 p-2.5 text-brand-700">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Public alerts</p>
            <p className="text-xs text-slate-500">Broadcast warnings to citizens →</p>
          </div>
        </Link>
      </div>
    </div>
  );
}