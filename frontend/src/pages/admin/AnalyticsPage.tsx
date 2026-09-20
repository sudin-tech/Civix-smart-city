import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dashboardApi } from "@/services/endpoints";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import { ErrorState, Spinner } from "@/components/ui/States";
import { formatSeconds, CATEGORY_LABEL } from "@/utils/format";
import { BarChart3, Timer } from "lucide-react";

const PIE_COLORS = ["#187e4b", "#2e667e", "#d97706", "#7c3aed", "#dc2626", "#0891b2", "#64748b"];

export function AnalyticsPage() {
  const metrics = useQuery({ queryKey: ["dashboard", "metrics"], queryFn: dashboardApi.metrics });
  const categories = useQuery({ queryKey: ["dashboard", "categories"], queryFn: dashboardApi.categories });
  const wards = useQuery({ queryKey: ["dashboard", "wards"], queryFn: dashboardApi.wards });
  const teams = useQuery({ queryKey: ["dashboard", "teams"], queryFn: dashboardApi.teamPerformance });

  const categoryData = (categories.data ?? []).map((c) => ({
    name: (CATEGORY_LABEL[c.category] ?? c.category).split(" & ")[0],
    count: c.count,
  }));

  const wardData = (wards.data ?? []).map((w) => ({ name: w.ward, count: w.count }));

  const teamData = (teams.data ?? [])
    .filter((t) => t.total_tasks > 0)
    .map((t) => ({
      name: t.team,
      completed: t.completed_tasks,
      open: t.open_tasks,
      overdue: t.overdue_tasks,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Analytics</h1>
        <p className="text-sm text-slate-600">How the response loop is performing across the city.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Resolution rate"
          value={metrics.data ? `${metrics.data.resolution_rate_percent}%` : "—"}
          hint="Resolved vs total"
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          tone="success"
        />
        <StatCard
          label="Avg time to resolve"
          value={metrics.data ? formatSeconds(metrics.data.avg_resolution_seconds) : "—"}
          hint="From report to resolution"
          icon={<Timer className="h-5 w-5" aria-hidden="true" />}
        />
        <StatCard
          label="SLA compliance"
          value={metrics.data ? `${Math.round(metrics.data.sla_compliance_percent)}%` : "—"}
          hint="Within target duration"
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          tone={metrics.data && metrics.data.sla_compliance_percent >= 60 ? "success" : "danger"}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Incidents by category" subtitle="All-time volume per problem type." />
          {categories.isLoading ? (
            <Spinner label="Loading…" />
          ) : categories.isError ? (
            <ErrorState message="Could not load category data." onRetry={() => categories.refetch()} />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={categoryData} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={54} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#187e4b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <CardHeader title="Incidents by ward" subtitle="Where the workload concentrates." />
          {wards.isLoading ? (
            <Spinner label="Loading…" />
          ) : wards.isError ? (
            <ErrorState message="Could not load ward data." onRetry={() => wards.refetch()} />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={wardData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label={(props: any) => props.name}
                  fill="#187e4b"
                >
                  {wardData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Team workload"
          subtitle="Completed, open and overdue tasks per field team."
        />
        {teams.isLoading ? (
          <Spinner label="Loading…" />
        ) : teams.isError ? (
          <ErrorState message="Could not load team data." onRetry={() => teams.refetch()} />
        ) : teamData.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No task data yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={teamData} margin={{ left: -20, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} height={40} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="completed" name="Completed" fill="#187e4b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="open" name="Open" fill="#d97706" radius={[4, 4, 0, 0]} />
              <Bar dataKey="overdue" name="Overdue" fill="#dc2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  );
}