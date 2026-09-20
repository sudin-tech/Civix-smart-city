import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { environmentalApi } from "@/services/endpoints";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { AlertSeverityBadge } from "@/components/Badges";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import { fmtDateTimeShort } from "@/utils/datetime";
import { Megaphone, Trash2 } from "lucide-react";

export function AlertsPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const query = useQuery({ queryKey: ["alerts"], queryFn: () => environmentalApi.alerts(false) });

  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => environmentalApi.toggleAlert(id, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }),
  });

  const remove = useMutation({
    mutationFn: ({ id, title }: { id: number; title: string }) => {
      if (!window.confirm(`Delete alert "${title}"? This cannot be undone.`)) {
        return Promise.reject(new Error("cancelled"));
      }
      return environmentalApi.deleteAlert(id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Public alerts</h1>
          <p className="text-sm text-slate-600">Broadcast urgent environmental information to citizens.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Megaphone className="h-4 w-4" aria-hidden="true" />
          New alert
        </Button>
      </div>

      {query.isLoading ? (
        <Spinner label="Loading alerts…" />
      ) : query.isError ? (
        <ErrorState message="Could not load alerts." onRetry={() => query.refetch()} />
      ) : (query.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-6 w-6" aria-hidden="true" />}
          title="No alerts yet"
          body="Create an alert to broadcast it to citizens and the dashboard."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {query.data!.map((a) => (
            <div key={a.id} className={`card p-5 ${a.is_active ? "border-l-4 border-l-brand-700" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900">{a.title}</h2>
                    <AlertSeverityBadge severity={a.severity} />
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{a.message}</p>
                </div>
                <span className={`badge shrink-0 ${a.is_active ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>
                  {a.is_active ? "Active" : "Inactive"}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div>
                  <span className="font-semibold">Category:</span> {a.category.replaceAll("_", " ")}
                  {a.ward ? <span> · <span className="font-semibold">Ward:</span> {a.ward}</span> : null}
                </div>
                <div>
                  {a.start_at && <span>From {fmtDateTimeShort(a.start_at)}</span>}
                  {a.expires_at && <span> · until {fmtDateTimeShort(a.expires_at)}</span>}
                </div>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => toggle.mutate({ id: a.id, active: !a.is_active })}
                  loading={toggle.isPending}
                >
                  {a.is_active ? "Deactivate" : "Activate"}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => remove.mutate({ id: a.id, title: a.title })}
                  loading={remove.isPending}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {createOpen && <CreateAlertModal onClose={() => setCreateOpen(false)} />}
    </div>
  );
}

function CreateAlertModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [severity, setSeverity] = useState("INFO");
  const [category, setCategory] = useState("GENERAL");
  const [ward, setWard] = useState("");
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      environmentalApi.createAlert({
        title,
        message,
        severity,
        category,
        ward: ward || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      queryClient.invalidateQueries({ queryKey: ["environmental-snapshot"] });
      onClose();
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Could not create alert."),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Broadcast a public alert"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => create.mutate()} disabled={!title.trim() || !message.trim()} loading={create.isPending}>
            Broadcast alert
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="alert-title">Title</label>
          <input id="alert-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Air quality advisory" />
        </div>
        <div>
          <label className="label" htmlFor="alert-msg">Message</label>
          <textarea id="alert-msg" className="input" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What citizens should know." />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="alert-sev">Severity</label>
            <select id="alert-sev" className="input" value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="INFO">Info</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="alert-cat">Category</label>
            <select id="alert-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {["GENERAL", "AIR_QUALITY", "FLOOD", "WEATHER", "LANDSLIDE"].map((c) => (
                <option key={c} value={c}>{c.replaceAll("_", " ")}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="alert-ward">Ward (optional, blank = city-wide)</label>
          <input id="alert-ward" className="input" value={ward} onChange={(e) => setWard(e.target.value)} placeholder="Ward 4" />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}