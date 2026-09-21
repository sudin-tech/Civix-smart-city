import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { teamsApi } from "@/services/endpoints";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import { PriorityBadge, SlaBadge, StatusBadge } from "@/components/Badges";
import { fromNow } from "@/utils/format";
import { Wrench } from "lucide-react";

export function TeamDashboard() {
  const myTeams = useQuery({ queryKey: ["my-teams"], queryFn: teamsApi.my });
  const firstTeamId = myTeams.data?.[0]?.id;
  const tasks = useQuery({
    queryKey: ["tasks", firstTeamId],
    queryFn: () => teamsApi.tasks(firstTeamId!),
    enabled: !!firstTeamId,
  });

  const myTasks = tasks.data ?? [];
  const open = myTasks.filter((t) => !["VERIFIED", "CANCELLED", "REJECTED"].includes(t.status));
  const critical = open.filter((t) => t.priority_level === "CRITICAL");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">My tasks</h1>
        <p className="text-sm text-slate-600">
          {myTeams.data?.[0]?.name ?? "Field assignments"} · {open.length} open · {critical.length} critical
        </p>
      </div>

      {myTeams.isLoading ? (
        <Spinner label="Loading your team…" />
      ) : myTeams.isError ? (
        <ErrorState message="Could not load your team." onRetry={() => myTeams.refetch()} />
      ) : (myTeams.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Wrench className="h-6 w-6" aria-hidden="true" />}
          title="You're not on a field team yet"
          body="Seed team members are pre-assigned. Ask an administrator to add your account."
        />
      ) : tasks.isLoading ? (
        <Spinner label="Loading tasks…" />
      ) : tasks.isError ? (
        <ErrorState message="Could not load tasks." onRetry={() => tasks.refetch()} />
      ) : myTasks.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-6 w-6" aria-hidden="true" />}
          title="No assignments yet"
          body="When the dispatcher assigns a report to your team, it appears here."
        />
      ) : (
        <div className="stagger grid gap-3">
          {myTasks
            .sort((a, b) => (a.priority_level < b.priority_level ? 1 : -1))
            .map((t) => (
              <Link
                key={t.id}
                to={`/team/tasks/${t.id}`}
                className="group flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">#{t.id}</span>
                    <p className="font-bold text-slate-900 group-hover:text-brand-700">
                      {t.category.replaceAll("_", " ")}
                    </p>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{t.description}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {t.ward ?? t.address ?? "Location pending"} · {t.subcategory ?? ""} · reporter{" "}
                    {t.reporter_name ?? "citizen"} · {fromNow(t.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2 lg:flex-col lg:items-end">
                  <PriorityBadge level={t.priority_level} score={t.priority_score} />
                  <SlaBadge dueAt={t.sla_due_at} overdue={t.sla_overdue} />
                </div>
              </Link>
            ))}
        </div>
      )}

      {open.length > 0 && (
        <Card className="bg-brand-950 text-white">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-sans text-base font-semibold leading-snug text-white">
                {critical.length > 0
                  ? `${critical.length} critical task${critical.length === 1 ? "" : "s"} need attention`
                  : "Good, no critical tasks right now"}
              </p>
              <p className="text-sm text-brand-100/80">Priority-sorted task list is above. Tackle the top first.</p>
            </div>
            <Link to="/team/map" className="btn-secondary shrink-0">
              Open field map
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}