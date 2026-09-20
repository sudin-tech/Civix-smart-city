import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AssignModal } from "./AssignModal";
import { StatusModal, VerifyModal } from "./StatusModal";
import { PhotoUploader } from "@/components/Photos";
import { Button } from "@/components/ui/Button";
import { reportsApi } from "@/services/endpoints";
import type { ReportDetail, User } from "@/types";
import { BadgeCheck, CheckCircle2, Flag, Handshake, Play, ThumbsDown, UserCheck, XCircle } from "lucide-react";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">{title}</p>
      {children}
    </div>
  );
}

export function ReportActions({ report, user }: { report: ReportDetail; user: User }) {
  const queryClient = useQueryClient();
  const [assignOpen, setAssignOpen] = useState(false);
  const [action, setAction] = useState<string | null>(null);
  const [verifyOpen, setVerifyOpen] = useState(false);

  const uploadPhoto = useMutation({
    mutationFn: ({ file, kind }: { file: File; kind: string }) => reportsApi.uploadPhoto(report.id, file, kind),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["report", report.id] }),
  });

  const terminal = ["VERIFIED", "CANCELLED", "REJECTED"].includes(report.status);

  // Common evidence uploader (citizen reporter or team/admin)
  const canUpload =
    user.role !== "CITIZEN" ||
    report.reported_by === user.id;

  return (
    <div className="space-y-5">
      {user.role === "ADMIN" && (
        <Section title="Operations">
          <div className="space-y-3">
            <Button className="w-full" onClick={() => setAssignOpen(true)} disabled={terminal}>
              <Handshake className="h-4 w-4" aria-hidden="true" />
              {report.assigned_team_id ? "Reassign team" : "Assign team"}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setAction("REJECTED")} disabled={terminal}>
                <ThumbsDown className="h-4 w-4" aria-hidden="true" />
                Reject
              </Button>
              <Button variant="danger" onClick={() => setAction("CANCELLED")} disabled={terminal}>
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Cancel
              </Button>
            </div>
          </div>
        </Section>
      )}

      {user.role === "TEAM_MEMBER" && (
        <Section title="Field action">
          <div className="space-y-2">
            {report.status === "ASSIGNED" && (
              <Button className="w-full " onClick={() => setAction("ACCEPTED")}>
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                Accept task
              </Button>
            )}
            {report.status === "ASSIGNED" && (
              <Button variant="secondary" className="w-full" onClick={() => setAction("REJECTED")}>
                <ThumbsDown className="h-4 w-4" aria-hidden="true" />
                Decline task
              </Button>
            )}
            {report.status === "REJECTED" && (
              <Button variant="secondary" className="w-full" onClick={() => setAction("REASSIGNMENT_REQUESTED")}>
                <Flag className="h-4 w-4" aria-hidden="true" />
                Request reassignment
              </Button>
            )}
            {["ACCEPTED", "REASSIGNMENT_REQUESTED"].includes(report.status) && (
              <Button className="w-full" onClick={() => setAction("IN_PROGRESS")}>
                <Play className="h-4 w-4" aria-hidden="true" />
                Start work
              </Button>
            )}
            {report.status === "IN_PROGRESS" && (
              <Button variant="success" className="w-full" onClick={() => setAction("RESOLVED")}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Mark resolved — request verification
              </Button>
            )}
          </div>
        </Section>
      )}

      {user.role === "CITIZEN" && report.status === "RESOLVED" && report.verification_status === "PENDING" && (
        <Section title="Your confirmation needed">
          <p className="mb-3 text-sm text-slate-600">
            The team says this is fixed. Confirm it's resolved to close the loop — or dispute it and we'll follow up.
          </p>
          <Button className="w-full" onClick={() => setVerifyOpen(true)}>
            <BadgeCheck className="h-4 w-4" aria-hidden="true" />
            Review the resolution
          </Button>
        </Section>
      )}

      {user.role === "CITIZEN" && report.verification_status === "VERIFIED" && (
        <Section title="Verified">
          <p className="flex items-center gap-2 text-sm text-slate-700">
            <BadgeCheck className="h-5 w-5 text-brand-600" aria-hidden="true" />
            {report.verification?.note ?? "You confirmed this report is resolved."}
          </p>
          {report.verification?.verified_at && (
            <p className="mt-1 text-xs text-slate-500">
              Confirmed at {new Date(report.verification.verified_at).toLocaleString()}
            </p>
          )}
        </Section>
      )}

      {user.role === "CITIZEN" && report.verification_status === "DISPUTED" && (
        <Section title="Disputed — under review">
          <p className="text-sm text-slate-600">A municipal operator will review this report and follow up.</p>
        </Section>
      )}

      {canUpload && (
        <Section title="Evidence photos">
          <PhotoUploader
            uploading={uploadPhoto.isPending}
            onUpload={async (file, kind) => {
              await uploadPhoto.mutateAsync({ file, kind });
            }}
          />
        </Section>
      )}

      {report.status_history.some((h) => h.new_status === "RESOLVED") && report.resolution_note && (
        <Section title="Resolution note">
          <p className="text-sm text-slate-700">{report.resolution_note}</p>
        </Section>
      )}

      {assignOpen && <AssignModal report={report} onClose={() => setAssignOpen(false)} />}
      {verifyOpen && <VerifyModal report={report} onClose={() => setVerifyOpen(false)} />}

      {action && (
        <StatusModal
          report={report}
          nextStatus={action}
          title={`${action.charAt(0) + action.slice(1).toLowerCase()} report #${report.id}`}
          confirmLabel={
            action === "REJECTED"
              ? "Reject report"
              : action === "CANCELLED"
                ? "Cancel report"
                : action === "ACCEPTED"
                  ? "Accept task"
                  : action === "IN_PROGRESS"
                    ? "Start work"
                    : "Mark resolved"
          }
          help={
            action === "RESOLVED"
              ? "The citizen verifier will be notified automatically."
              : action === "ACCEPTED"
                ? "Accepting assigns this task to your team."
                : action === "REASSIGNMENT_REQUESTED"
                  ? "Flag this for admin reassignment."
                  : "This adds a registry note."
          }
          requiresResolutionNote={action === "RESOLVED"}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  );
}