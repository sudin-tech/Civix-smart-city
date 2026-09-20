import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/endpoints";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import { PriorityBadge, SlaBadge, StatusBadge } from "@/components/Badges";
import { CATEGORY_LABEL } from "@/utils/format";
import { ClipboardList, Search } from "lucide-react";

const STATUS_FILTERS = [
  { value: "OPEN", label: "Open" },
  { value: "REPORTED", label: "Reported" },
  { value: "ASSIGNED", label: "Assigned" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "VERIFIED", label: "Verified" },
];

const PRIORITY_FILTERS = ["", "LOW", "MEDIUM", "HIGH", "CRITICAL"];

export function IncidentQueuePage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("OPEN");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [ward, setWard] = useState("");

  const query = useQuery({
    queryKey: ["reports", { status, priority, category, ward, search, limit: 100 }],
    queryFn: () =>
      reportsApi.list({
        status: status || undefined,
        priority: priority || undefined,
        category: category || undefined,
        ward: ward || undefined,
        search: search || undefined,
        limit: 100,
        sort: "priority",
      }),
  });

  const wards = useQuery({
    queryKey: ["wards"],
    queryFn: () => dashboardWards(),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Incident queue</h1>
        <p className="text-sm text-slate-600">
          Sorted by priority, then SLA due date. Tap any incident to work it.
        </p>
      </div>

      <div className="card space-y-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              className="input pl-9"
              placeholder="Search description, address, subcategory…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="input w-full lg:w-48" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select className="input w-full lg:w-40" value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Priority">
            {PRIORITY_FILTERS.map((p) => (
              <option key={p} value={p}>{p === "" ? "All priorities" : p.charAt(0) + p.slice(1).toLowerCase()}</option>
            ))}
          </select>
          <select className="input w-full lg:w-40" value={ward} onChange={(e) => setWard(e.target.value)} aria-label="Ward">
            <option value="">All wards</option>
            {(wards.data ?? []).map((w: string) => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s.value}
              onClick={() => setStatus(s.value)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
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
        <Spinner label="Loading queue…" />
      ) : query.isError ? (
        <ErrorState message="Could not load the queue." onRetry={() => query.refetch()} />
      ) : (query.data?.items?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
          title="No incidents match"
          body="Try clearing a filter to see all reports."
        />
      ) : (
        <div className="page-theme overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Incident</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="hidden px-4 py-3 md:table-cell">Team</th>
                <th className="hidden px-4 py-3 lg:table-cell">SLA</th>
                <th className="hidden px-4 py-3 xl:table-cell">Ward</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {query.data!.items.map((r) => (
                <tr
                  key={r.id}
                  className="cursor-pointer hover:bg-brand-50/40"
                  onClick={() => navigate(`/admin/reports/${r.id}`)}
                >
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs text-slate-400">#{r.id}</span>{" "}
                    <span className="font-semibold text-slate-900">
                      {CATEGORY_LABEL[r.category] ?? r.category}
                    </span>
                    <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-slate-500">{r.description}</p>
                    {r.duplicates_count > 0 && (
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        +{r.duplicates_count} same incident
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge level={r.priority_level} score={r.priority_score} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">{r.assigned_team_name ?? "—"}</td>
                  <td className="hidden px-4 py-3 lg:table-cell">
                    <SlaBadge dueAt={r.sla_due_at} overdue={r.sla_overdue} />
                  </td>
                  <td className="hidden px-4 py-3 xl:table-cell">{r.ward ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

async function dashboardWards(): Promise<string[]> {
  const r = await reportsApi.list({ limit: 100 });
  const set = new Set<string>();
  for (const item of r.items) if (item.ward) set.add(item.ward);
  return [...set].sort();
}