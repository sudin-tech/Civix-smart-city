"""Central status transition orchestration.

Every important state change flows through this module so that:
  * illegal transitions are rejected,
  * an audit record is always written,
  * side effects (timestamps, notifications) are centralized and consistent.
"""

from __future__ import annotations

from datetime import datetime, timezone

from app.core.enums import (
    NotificationType,
    ReportStatus,
    VerificationStatus,
)
from app.core.config import settings
from app.db.models.report import Report, ReportStatusHistory, ReportVerification
from app.db.models.user import User
from app.services import dedup, emails, notifications

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    ReportStatus.REPORTED.value: {
        ReportStatus.ASSIGNED.value,
        ReportStatus.REJECTED.value,
        ReportStatus.CANCELLED.value,
    },
    ReportStatus.ASSIGNED.value: {
        ReportStatus.ACCEPTED.value,
        ReportStatus.REASSIGNMENT_REQUESTED.value,
        ReportStatus.REJECTED.value,
        ReportStatus.CANCELLED.value,
    },
    ReportStatus.REASSIGNMENT_REQUESTED.value: {
        ReportStatus.ASSIGNED.value,
        ReportStatus.CANCELLED.value,
    },
    ReportStatus.ACCEPTED.value: {
        ReportStatus.IN_PROGRESS.value,
        ReportStatus.CANCELLED.value,
    },
    ReportStatus.IN_PROGRESS.value: {
        ReportStatus.RESOLVED.value,
        ReportStatus.CANCELLED.value,
    },
    ReportStatus.RESOLVED.value: {
        ReportStatus.ASSIGNED.value,  # reopen after dispute / administrative review
        ReportStatus.VERIFIED.value,
    },
    ReportStatus.REJECTED.value: {
        ReportStatus.ASSIGNED.value,
        ReportStatus.CANCELLED.value,
    },
    ReportStatus.CANCELLED.value: set(),
    ReportStatus.VERIFIED.value: set(),
}


class StatusWorkflowError(Exception):
    pass


def can_transition(current: str, new: str) -> bool:
    return new in ALLOWED_TRANSITIONS.get(current, set())


async def change_status(
    db,
    report: Report,
    new_status: str,
    *,
    user,
    note: str | None = None,
    resolution_note: str | None = None,
) -> Report:
    old_status = report.status
    if old_status == new_status:
        raise StatusWorkflowError(f"Report is already {new_status}.")

    if not can_transition(old_status, new_status):
        raise StatusWorkflowError(
            f"Transition {old_status} → {new_status} is not allowed."
        )

    if new_status == ReportStatus.RESOLVED.value and not (resolution_note or report.resolution_note):
        raise StatusWorkflowError("Resolution details are required before marking a report resolved.")

    now = datetime.now(timezone.utc)

    report.status = new_status
    report.updated_at = now

    if new_status == ReportStatus.ACCEPTED.value and report.response_started_at is None:
        report.response_started_at = now
    if new_status == ReportStatus.RESOLVED.value:
        report.resolved_at = now
        if resolution_note:
            report.resolution_note = resolution_note
        report.resolved_by = user.id
    if new_status == ReportStatus.REASSIGNMENT_REQUESTED.value or new_status == ReportStatus.CANCELLED.value:
        report.assigned_team_id = None

    history = ReportStatusHistory(
        report_id=report.id,
        old_status=old_status,
        new_status=new_status,
        changed_by=user.id,
        note=note,
        created_at=now,
    )
    db.add(history)
    db.add(report)

    await _side_effect_notifications(db, report, new_status, old_status)

    if new_status in (
        ReportStatus.RESOLVED.value,
        ReportStatus.REJECTED.value,
        ReportStatus.CANCELLED.value,
    ):
        await _mirror_terminal_to_group(
            db, report, new_status, user=user,
            note=note, resolution_note=resolution_note,
        )

    return report


async def create_verification(db, report: Report, citizen_id: int, approved: bool,
                              note: str | None = None) -> ReportVerification:
    """Citizen verification of a resolved report. Disputes re-open the loop."""
    if report.status != ReportStatus.RESOLVED.value:
        raise StatusWorkflowError("Report must be resolved before it can be verified.")

    now = datetime.now(timezone.utc)
    verification = ReportVerification(
        report_id=report.id,
        citizen_id=citizen_id,
        status=VerificationStatus.VERIFIED.value if approved else VerificationStatus.DISPUTED.value,
        note=note,
        verified_at=None if not approved else now,
    )
    db.add(verification)

    if approved:
        report.status = ReportStatus.VERIFIED.value
        report.verified_at = now
        report.updated_at = now
        db.add(ReportStatusHistory(
            report_id=report.id,
            old_status=ReportStatus.RESOLVED.value,
            new_status=ReportStatus.VERIFIED.value,
            changed_by=citizen_id,
            note="Citizen confirmed the problem was resolved.",
            created_at=now,
        ))
    else:
        report.internal_notes = (report.internal_notes or "") + (
            f"\n[Disputed @ {now.isoformat()}] Citizen says the problem remains."
        )
        report.updated_at = now
        db.add(ReportStatusHistory(
            report_id=report.id,
            old_status=report.status,
            new_status=report.status,
            changed_by=citizen_id,
            note="Resolution disputed by citizen. Admin review required.",
            created_at=now,
        ))

    db.add(report)
    return verification


async def _side_effect_notifications(db, report: Report, new_status: str, old_status: str) -> None:
    """In-app notifications driven by status changes (assignment, resolution...)."""
    role_hint = None
    if new_status in (ReportStatus.ASSIGNED.value, ReportStatus.REASSIGNMENT_REQUESTED.value):
        role_hint = "admin/team"
    elif new_status in (ReportStatus.ACCEPTED.value, ReportStatus.IN_PROGRESS.value):
        role_hint = "citizen"
    elif new_status == ReportStatus.RESOLVED.value:
        role_hint = "citizen"
    elif new_status == ReportStatus.REJECTED.value:
        role_hint = "citizen"

    if role_hint == "citizen":
        messages = {
            ReportStatus.ACCEPTED.value: ("Status update", "A response team accepted your report."),
            ReportStatus.IN_PROGRESS.value: ("Status update", "A response team started working on your report."),
            ReportStatus.RESOLVED.value: (
                "Issue resolved",
                "The reported issue has been resolved by the assigned team. Please verify the fix.",
            ),
            ReportStatus.REJECTED.value: ("Report rejected", "The municipality rejected this report. Contact support for details."),
        }
        if new_status in messages:
            title, body = messages[new_status]
            await notifications.notify(
                db,
                user_id=report.reported_by,
                type=NotificationType.STATUS_CHANGE.value if new_status != ReportStatus.RESOLVED.value else NotificationType.RESOLUTION.value,
                title=title,
                body=body,
                link=f"/citizen/reports/{report.id}",
                report_id=report.id,
            )
            if new_status == ReportStatus.RESOLVED.value:
                reporter = await db.get(User, report.reported_by)
                if reporter is not None:
                    await emails.send_email(
                        reporter.email,
                        f"Your reported issue #{report.id} has been resolved",
                        (
                            f"Good news — the issue you reported (#{report.id}) has been "
                            "resolved by the assigned team.\n\n"
                            f"Please verify the fix in the app: "
                            f"{settings.FRONTEND_ORIGIN}/citizen/reports/{report.id}"
                        ),
                    )


async def _mirror_terminal_to_group(
    db,
    report: Report,
    new_status: str,
    *,
    user,
    note: str | None = None,
    resolution_note: str | None = None,
) -> None:
    """Apply a terminal status (resolved / rejected / cancelled) to every other
    report grouped with the given one, notifying each affected citizen."""
    lead, siblings = await dedup.incident_group(db, report)
    group_members = ([lead] + siblings) if lead.id != report.id else siblings
    if not group_members:
        return

    now = datetime.now(timezone.utc)
    messages = {
        ReportStatus.RESOLVED.value: (
            "Issue resolved",
            "The reported issue has been resolved by the assigned team. Please verify the fix.",
        ),
        ReportStatus.REJECTED.value: (
            "Report rejected",
            "The municipality rejected this report. Contact support for details.",
        ),
        ReportStatus.CANCELLED.value: (
            "Report cancelled",
            "This report was closed along with a duplicate.",
        ),
    }
    title, body = messages.get(new_status, ("Status update", "Your report status changed."))

    for sibling in group_members:
        if sibling.status == new_status:
            continue
        previous = sibling.status
        sibling.status = new_status
        sibling.updated_at = now
        if new_status == ReportStatus.RESOLVED.value:
            sibling.resolved_at = now
            if resolution_note:
                sibling.resolution_note = resolution_note
            sibling.resolved_by = user.id
        elif new_status in (
            ReportStatus.REASSIGNMENT_REQUESTED.value,
            ReportStatus.CANCELLED.value,
        ):
            sibling.assigned_team_id = None
        db.add(ReportStatusHistory(
            report_id=sibling.id,
            old_status=previous,
            new_status=new_status,
            changed_by=user.id,
            note=note or f"Grouped duplicate — closed with report #{report.id}.",
            created_at=now,
        ))
        db.add(sibling)
        await notifications.notify(
            db,
            user_id=sibling.reported_by,
            type=NotificationType.RESOLUTION.value
            if new_status == ReportStatus.RESOLVED.value
            else NotificationType.STATUS_CHANGE.value,
            title=title,
            body=body,
            link=f"/citizen/reports/{sibling.id}",
            report_id=sibling.id,
        )
        if new_status == ReportStatus.RESOLVED.value:
            reporter = await db.get(User, sibling.reported_by)
            if reporter is not None:
                await emails.send_email(
                    reporter.email,
                    f"Your reported issue #{sibling.id} has been resolved",
                    (
                        f"Good news — the issue you reported (#{sibling.id}) has been "
                        "resolved by the assigned team.\n\n"
                        f"Please verify the fix in the app: "
                        f"{settings.FRONTEND_ORIGIN}/citizen/reports/{sibling.id}"
                    ),
                )