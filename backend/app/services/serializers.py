from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.enums import (
    ReportStatus,
    TeamStatus,
    UserRole,
    VerificationStatus,
)
from app.db.models.report import Report, ReportStatusHistory, ReportVerification
from app.db.models.team import Team, TeamMember
from app.db.models.user import User
from app.services.sla import is_overdue, sla_hours_for
from app.services.team_assignment import recommend_team

TERMINAL_STATUSES = {
    ReportStatus.VERIFIED.value,
    ReportStatus.CANCELLED.value,
    ReportStatus.REJECTED.value,
}


def report_load_options() -> list:
    """Options that eager-load every relationship serializers touch (async-safe)."""
    return [
        selectinload(Report.reporter),
        selectinload(Report.assigned_team),
        selectinload(Report.photos),
        selectinload(Report.status_history),
        selectinload(Report.verifications),
        selectinload(Report.resolver),
    ]


async def team_workload(db: AsyncSession, team_id: int) -> int:
    result = await db.execute(
        select(func.count(Report.id)).where(
            Report.assigned_team_id == team_id,
            Report.status.notin_(list(TERMINAL_STATUSES)),
        )
    )
    return int(result.scalar() or 0)


async def team_ids_for_user(db: AsyncSession, user_id: int) -> list[int]:
    result = await db.execute(
        select(TeamMember.team_id).where(TeamMember.user_id == user_id)
    )
    return list(result.scalars().all())


def user_public_name(user: User | None) -> str:
    return user.full_name if user else None


def photo_as_dict(photo) -> dict:
    return {
        "id": photo.id,
        "kind": photo.kind,
        "url": f"/uploads/{photo.filename}",
        "content_type": photo.content_type,
        "size_bytes": photo.size_bytes,
        "created_at": iso(photo.created_at),
    }


def iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


def report_summary(report: Report, *, team_name: str | None = None, reporter_name: str | None = None) -> dict:
    team_name = team_name or (report.assigned_team.name if report.assigned_team else None)
    reporter_name = reporter_name or (report.reporter.full_name if report.reporter else None)
    return {
        "id": report.id,
        "category": report.category,
        "subcategory": report.subcategory,
        "description": report.description,
        "latitude": report.latitude,
        "longitude": report.longitude,
        "address": report.address,
        "ward": report.ward,
        "severity": report.severity,
        "status": report.status,
        "priority_score": report.priority_score,
        "priority_level": report.priority_level,
        "priority_reasons": report.priority_reasons,
        "sla_hours": sla_hours_for(report.priority_level),
        "sla_due_at": iso(report.sla_due_at),
        "sla_overdue": is_overdue(report.sla_due_at),
        "created_at": iso(report.created_at),
        "updated_at": iso(report.updated_at),
        "resolved_at": iso(report.resolved_at),
        "verified_at": iso(report.verified_at),
        "reported_by": report.reported_by,
        "reporter_name": reporter_name,
        "assigned_team_id": report.assigned_team_id,
        "assigned_team_name": team_name,
        "resolution_note": report.resolution_note,
        "duplicate_of_id": report.duplicate_of_id,
        "duplicates_count": 0,
        "is_seed": report.is_seed,
    }


async def report_detail(db: AsyncSession, report: Report, *, viewer_role: str) -> dict:
    data = report_summary(report)

    data["duplicates_count"] = 0
    group_lead_id = report.duplicate_of_id or report.id
    if report.duplicate_of_id is None:
        children_rows = (
            (await db.execute(
                select(Report).options(*report_load_options())
                .where(Report.duplicate_of_id == report.id)
                .order_by(Report.created_at)
            ))
            .scalars()
            .all()
        )
        data["duplicates_count"] = len(children_rows)
        if viewer_role == UserRole.ADMIN.value:
            data["duplicates"] = [report_summary(child) for child in children_rows]
    else:
        group_size = (
            await db.execute(
                select(func.count(Report.id)).where(
                    Report.duplicate_of_id == group_lead_id
                )
            )
        ).scalar() or 0
        data["duplicates_count"] = int(group_size)

    data["details"] = report.details or {}
    data["photos"] = [photo_as_dict(p) for p in report.photos]
    data["status_history"] = await serialize_history(db, report.id)
    data["response_started_at"] = iso(report.response_started_at)
    data["resolved_by_name"] = None
    if report.resolver:
        data["resolved_by_name"] = report.resolver.full_name

    verification = await latest_verification(db, report.id)
    if verification:
        data["verification"] = {
            "status": verification.status,
            "note": verification.note,
            "verified_at": iso(verification.verified_at),
            "citizen_id": verification.citizen_id,
        }
        data["verification_status"] = verification.status
    else:
        data["verification_status"] = VerificationStatus.PENDING.value

    team = await db.get(Team, report.assigned_team_id) if report.assigned_team_id else None
    if team:
        workload = await team_workload(db, team.id)
        data["assigned_team"] = {
            "id": team.id,
            "name": team.name,
            "department": team.department,
            "workload": workload,
            "capacity": team.capacity,
            "status": team.status,
        }
    else:
        data["assigned_team"] = None

    if viewer_role == UserRole.ADMIN.value:
        data["internal_notes"] = report.internal_notes

    return data


async def latest_verification(db: AsyncSession, report_id: int) -> ReportVerification | None:
    result = await db.execute(
        select(ReportVerification)
        .where(ReportVerification.report_id == report_id)
        .order_by(ReportVerification.id.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def serialize_history(db: AsyncSession, report_id: int) -> list[dict]:
    result = await db.execute(
        select(ReportStatusHistory, User.full_name)
        .outerjoin(User, User.id == ReportStatusHistory.changed_by)
        .where(ReportStatusHistory.report_id == report_id)
        .order_by(ReportStatusHistory.created_at)
    )
    rows = result.all()
    return [
        {
            "old_status": h.old_status,
            "new_status": h.new_status,
            "note": h.note,
            "changed_by": h.changed_by,
            "changed_by_name": name,
            "created_at": iso(h.created_at),
        }
        for h, name in rows
    ]


async def get_recommendation(db: AsyncSession, report: Report) -> dict | None:
    teams = (await db.execute(select(Team).where(Team.status == TeamStatus.ACTIVE.value))).scalars().all()
    candidate_teams = []
    for t in teams:
        t.current_workload = await team_workload(db, t.id)
        candidate_teams.append(t)
    result = recommend_team(
        teams=candidate_teams,
        category=report.category,
        ward=report.ward,
    )
    if result.team_id is None:
        return None
    return result.as_dict()