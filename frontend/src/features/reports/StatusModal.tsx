import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { reportsApi } from "@/services/endpoints";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { ReportDetail } from "@/types";

export function StatusModal({
  report,
  nextStatus,
  title,
  confirmLabel,
  help,
  requiresResolutionNote = false,
  onClose,
}: {
  report: ReportDetail;
  nextStatus: string;
  title: string;
  confirmLabel: string;
  help: string;
  requiresResolutionNote?: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      reportsApi.changeStatus(report.id, nextStatus, {
        note: note.trim() || undefined,
        resolution_note: nextStatus === "RESOLVED" ? note.trim() || undefined : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report", report.id] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Could not update status."),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={requiresResolutionNote && !note.trim()}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-600">{help}</p>
        <div>
          <span className="label">
            {requiresResolutionNote ? "Resolution summary (required)" : "Note"}
          </span>
          <textarea
            className="input"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              requiresResolutionNote
                ? "e.g. Debris removed, site swept and handed back to ward."
                : "Optional note for the registry."
            }
            autoFocus
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}

export function VerifyModal({
  report,
  onClose,
}: {
  report: ReportDetail;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [approved, setApproved] = useState(true);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => reportsApi.verify(report.id, approved, note.trim() || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report", report.id] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Could not submit verification."),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={report.id ? `Verify report #${report.id}` : "Verify report"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            variant={approved ? "success" : "danger"}
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
          >
            {approved ? "Confirm it's fixed" : "Dispute resolution"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setApproved(true);
              setError(null);
            }}
            className={`flex flex-1 flex-col items-center gap-1 rounded-xl border p-4 ${
              approved ? "border-brand-600 bg-brand-50/70" : "border-slate-200 bg-white"
            }`}
          >
            <span className="text-2xl" aria-hidden="true">✅</span>
            <span className="text-sm font-bold text-slate-900">Fixed</span>
            <span className="text-center text-xs text-slate-500">The problem is resolved. Close the loop.</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setApproved(false);
              setError(null);
            }}
            className={`flex flex-1 flex-col items-center gap-1 rounded-xl border p-4 ${
              !approved ? "border-red-500 bg-red-50/70" : "border-slate-200 bg-white"
            }`}
          >
            <span className="text-2xl" aria-hidden="true">❌</span>
            <span className="text-sm font-bold text-slate-900">Not fixed</span>
            <span className="text-center text-xs text-slate-500">Still a problem. Send it back to the team.</span>
          </button>
        </div>
        <div>
          <span className="label">Your comment (optional)</span>
          <textarea
            className="input"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={approved ? "Thanks for the quick work!" : "e.g. The pile is still there, please follow up."}
            autoFocus
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}