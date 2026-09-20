import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/endpoints";
import { useAuth } from "@/app/auth";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import { Spinner, ErrorState } from "@/components/ui/States";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { EnvironmentalLeaves } from "@/components/EnvironmentalSnapshot";
import { ReportMap, type MapMarker } from "@/components/ReportMap";
import { fromNow } from "@/utils/format";
import { KTM_CENTER } from "@/utils/geo";
import { ClipboardList, FilePlus2, MapPin, Megaphone } from "lucide-react";

export function CitizenDashboard() {
  const { user } = useAuth();
  const myReports = useQuery({
    queryKey: ["reports", { mine: true, limit: 5 }],
    queryFn: () => reportsApi.list({ mine: true, limit: 5, sort: "created" }),
  });
  const meList = myReports.data;
  const pinned = user?.ward ?? "Ward 1";

  const nearby = useQuery({
    queryKey: ["reports", { scope: "nearby", limit: 60 }],
    queryFn: () => reportsApi.list({ scope: "nearby", limit: 60 }),
  });

  const openCount = (meList?.items ?? []).filter((r) => !["VERIFIED", "CANCELLED", "REJECTED"].includes(r.status)).length;

  const markers: MapMarker[] = (nearby.data?.items ?? [])
    .filter((r) => r.latitude !== null && r.longitude !== null)
    .map((r) => ({
      id: r.id,
      latitude: r.latitude!,
      longitude: r.longitude!,
      priority: r.priority_level,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Welcome back, {user?.full_name.split(" ")[0]}</h1>
          <p className="text-sm text-slate-600">
            Reporting from <span className="font-semibold">{pinned}</span> — track your reports and the city around you.
          </p>
        </div>
        <Link to="/citizen/new" className="btn-primary">
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          Report a problem
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="My reports"
          value={meList?.meta.total ?? "—"}
          hint="All time"
          icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
        />
        <StatCard
          label="Still open"
          value={openCount}
          hint="Awaiting resolution"
          icon={<MapPin className="h-5 w-5" aria-hidden="true" />}
          tone="warn"
        />
        <StatCard
          label="Active alerts"
          value={<span>city-wide</span>}
          hint="See below"
          icon={<Megaphone className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <EnvironmentalLeaves />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Recent public incidents</h2>
              <p className="text-sm text-slate-600">What neighbours are reporting.</p>
            </div>
            <Link to="/citizen/reports" className="text-sm font-bold text-brand-700 hover:text-brand-800">
              My reports →
            </Link>
          </div>
          <div className="h-80">
            <ReportMap height="h-80" center={KTM_CENTER} zoom={11} markers={markers} locateOnLoad />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="My recent reports"
            subtitle="Track the status of your submissions."
            action={
              <Link to="/citizen/new" className="text-sm font-bold text-brand-700 hover:text-brand-800">
                New report →
              </Link>
            }
          />
          {myReports.isLoading ? (
            <Spinner label="Loading your reports…" />
          ) : myReports.isError ? (
            <ErrorState message="Could not load your reports." onRetry={() => myReports.refetch()} />
          ) : (meList?.items?.length ?? 0) === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-600">You haven't reported anything yet.</p>
              <Link to="/citizen/new" className="mt-3 inline-block text-sm font-bold text-brand-700 hover:text-brand-800">
                Report your first problem →
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {meList?.items.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link to={`/citizen/reports/${r.id}`} className="flex items-center justify-between gap-3 px-1 py-3 hover:bg-slate-50/60">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {r.id} · {r.category.replaceAll("_", " ")}
                      </p>
                      <p className="truncate text-xs text-slate-500">{fromNow(r.created_at)}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <PriorityBadge level={r.priority_level} score={r.priority_score} />
                      <StatusBadge status={r.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}