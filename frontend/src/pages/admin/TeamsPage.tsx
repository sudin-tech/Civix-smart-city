import { useQuery } from "@tanstack/react-query";
import { teamsApi } from "@/services/endpoints";
import { Card, CardHeader } from "@/components/ui/Card";
import { ErrorState, Spinner } from "@/components/ui/States";
import type { Team } from "@/types";

function loadBar(team: Team) {
  const pct = team.capacity > 0 ? Math.min(100, Math.round((team.workload / team.capacity) * 100)) : 0;
  const tone = pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-brand-600";
  return (
    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function TeamsPage() {
  const query = useQuery({ queryKey: ["teams"], queryFn: teamsApi.list });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Field teams</h1>
        <p className="text-sm text-slate-600">Capacity, current load and who's on each crew.</p>
      </div>

      {query.isLoading ? (
        <Spinner label="Loading teams…" />
      ) : query.isError ? (
        <ErrorState message="Could not load teams." onRetry={() => query.refetch()} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {query.data!.map((team) => (
            <Card key={team.id}>
              <CardHeader
                title={team.name}
                subtitle={`${team.department.replaceAll("_", " ")} · ${team.supported_categories.length} categories · ${team.wards.length} wards`}
                action={
                  <span
                    className={`badge ${
                      team.status === "ACTIVE"
                        ? "bg-green-100 text-green-800"
                        : team.status === "AT_CAPACITY"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {team.status.replaceAll("_", " ")}
                  </span>
                }
              />
              <div className="flex items-end justify-between">
                <p className="text-2xl font-bold text-slate-900">
                  {team.workload}
                  <span className="text-sm font-semibold text-slate-500"> / {team.capacity} active</span>
                </p>
                <p className="text-xs font-semibold text-slate-500">
                  {team.capacity - team.workload} free slots
                </p>
              </div>
              {loadBar(team)}

              <div className="mt-4 flex flex-wrap gap-1.5">
                {team.supported_categories.map((c) => (
                  <span key={c} className="badge bg-slate-100 text-slate-700">
                    {c.replaceAll("_", " ")}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {team.members.map((m) => (
                  <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {m.full_name}
                    {m.is_lead && (
                      <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] font-bold text-brand-800">
                        LEAD
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}