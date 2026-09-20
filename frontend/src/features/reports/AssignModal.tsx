import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { reportsApi, teamsApi } from "@/services/endpoints";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ScoreRing } from "@/components/Recommendation";
import type { Recommendation, ReportDetail, Team } from "@/types";
import { BadgeCheck } from "lucide-react";

export function AssignModal({
  report,
  onClose,
}: {
  report: ReportDetail;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const teams = useQuery({ queryKey: ["teams"], queryFn: teamsApi.list });
  const [teamId, setTeamId] = useState<number | null>(report.recommendation?.team_id ?? null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const assign = useMutation({
    mutationFn: () => reportsApi.assign(report.id, teamId!, note || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report", report.id] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Could not assign."),
  });

  const rec = report.recommendation as Recommendation | null;
  const workload = (t: Team) => `${t.workload}/${t.capacity} active`;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Assign report #${report.id}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => teamId && assign.mutate()}
            disabled={!teamId || assign.isPending}
            loading={assign.isPending}
          >
            Assign team
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {rec && (
          <div className="flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/60 p-3">
            <ScoreRing score={rec.score} />
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-brand-700">Suggestion</p>
              <p className="text-sm font-bold text-slate-900">{rec.team_name}</p>
              <p className="text-xs text-slate-600">Score {rec.score}/100 · {rec.team_workload}</p>
            </div>
          </div>
        )}

        <div>
          <span className="label">Field team</span>
          <div className="grid gap-2">
            {teams.isLoading && <p className="text-sm text-slate-500">Loading teams…</p>}
            {teams.data?.map((t) => {
              const isRec = t.id === rec?.team_id;
              const active = teamId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTeamId(t.id)}
                  className={`flex items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? "border-brand-700 bg-brand-50/70"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span>
                    <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      {t.name}
                      {isRec && (
                        <BadgeCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />
                      )}
                    </span>
                    <span className="text-xs text-slate-500">
                      {t.department} · {t.supported_categories.length} categories
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-slate-600">{workload(t)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="label">Note to team (optional)</span>
          <textarea
            className="input"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Priority — damp waste, access via north gate."
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}