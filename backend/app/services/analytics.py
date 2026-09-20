from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.enums import ReportStatus
from app.db.models.report import Report
from app.db.models.team import Team
from app.services.serializers import report_load_options

TERMINAL_STATUSES = (
    ReportStatus.VERIFIED.value,
    ReportStatus.CANCELLED.value,
    ReportStatus.REJECTED.value,
)
RESOLVED_STATUSES = (ReportStatus.RESOLVED.value, ReportStatus.VERIFIED.value)


async def dashboard_metrics(db: AsyncSession, municipality_id: int | None = None) -> dict:
    async def count_where(*filters) -> int:
        stmt = select(func.count(Report.id))
        for f in filters:
            stmt = stmt.where(f)
        return int((await db.execute(stmt)).scalar() or 0)

    # KPIs treat a duplicate group as ONE incident (the lead report). Analytics
    # and hotspots intentionally still count every raw report.
    is_lead = Report.duplicate_of_id.is_(None)
    open_filter = Report.status.notin_(TERMINAL_STATUSES)
    m_id = Report.municipality_id == municipality_id if municipality_id else func.true()

    total_reports = await count_where(m_id, is_lead)
    open_reports = await count_where(m_id, is_lead, open_filter)
    critical_open = await count_where(m_id, is_lead, open_filter, Report.priority_level == "CRITICAL")

    now = datetime.now(timezone.utc)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    resolved_today = await count_where(m_id, is_lead, Report.resolved_at >= day_start)

    resolved_eligible = await count_where(m_id, is_lead, Report.status.in_(RESOLVED_STATUSES))
    resolved_verified = await count_where(m_id, is_lead, Report.status == ReportStatus.VERIFIED.value)

    # Response / resolution times in seconds
    stats = (
        await db.execute(
            select(
                func.avg(func.extract("epoch", Report.response_started_at - Report.created_at)),
                func.avg(func.extract("epoch", Report.resolved_at - Report.created_at)),
            ).where(m_id, is_lead)
        )
    ).one()
    avg_response_s = round(float(stats[0]), 1) if stats[0] is not None else 0
    avg_resolution_s = round(float(stats[1]), 1) if stats[1] is not None else 0

    sla_ok = (
        await db.execute(
            select(
                func.count(Report.id),
            ).where(
                m_id,
                is_lead,
                Report.status.in_(RESOLVED_STATUSES),
                Report.sla_due_at.is_not(None),
                Report.resolved_at <= Report.sla_due_at,
            )
        )
    ).scalar()

    sla_eligible = (
        await db.execute(
            select(func.count(Report.id)).where(
                m_id, is_lead, Report.status.in_(RESOLVED_STATUSES), Report.sla_due_at.is_not(None)
            )
        )
    ).scalar()

    sla_compliance = round(sla_ok / sla_eligible * 100, 1) if sla_eligible else 0.0
    resolution_rate = round(resolved_verified / resolved_eligible * 100, 1) if resolved_eligible else 0.0

    return {
        "total_reports": total_reports,
        "open_reports": open_reports,
        "critical_reports": critical_open,
        "resolved_today": resolved_today,
        "avg_response_seconds": avg_response_s,
        "avg_resolution_seconds": avg_resolution_s,
        "sla_compliance_percent": sla_compliance,
        "resolution_rate_percent": resolution_rate,
        "verified_reports": resolved_verified,
    }


async def reports_by_category(db: AsyncSession, municipality_id: int | None = None) -> list[dict]:
    m_id = Report.municipality_id == municipality_id if municipality_id else func.true()
    rows = (
        await db.execute(
            select(Report.category, func.count(Report.id)).where(m_id).group_by(Report.category)
        )
    ).all()
    return [{"category": c, "count": int(n)} for c, n in rows]


async def reports_by_ward(db: AsyncSession, municipality_id: int | None = None) -> list[dict]:
    m_id = Report.municipality_id == municipality_id if municipality_id else func.true()
    ward_label = func.coalesce(Report.ward, "Unknown")
    rows = (
        await db.execute(
            select(
                ward_label,
                func.count(Report.id),
                func.avg(Report.latitude),
                func.avg(Report.longitude),
            )
            .where(m_id)
            .group_by(ward_label)
        )
    ).all()
    return [
        {"ward": w, "count": int(n), "latitude": lat, "longitude": lng}
        for w, n, lat, lng in rows
    ]


async def hotspots(db: AsyncSession, municipality_id: int | None = None) -> list[dict]:
    m_id = Report.municipality_id == municipality_id if municipality_id else func.true()
    ward_label = func.coalesce(Report.ward, "Unknown")
    rows = (
        await db.execute(
            select(
                ward_label.label("ward"),
                Report.category,
                func.count(Report.id),
            )
            .where(m_id)
            .group_by(ward_label, Report.category)
            .order_by(func.count(Report.id).desc())
        )
    ).all()

    grouped: dict[str, dict] = {}
    for ward, category, n in rows:
        entry = grouped.setdefault(
            ward, {"ward": ward, "total": 0, "categories": {}, "latitude": None, "longitude": None}
        )
        entry["total"] += int(n)
        entry["categories"][category] = int(n)

    centroids = (
        await db.execute(
            select(
                ward_label,
                func.avg(Report.latitude),
                func.avg(Report.longitude),
            )
            .where(m_id)
            .group_by(ward_label)
        )
    ).all()
    for ward, lat, lng in centroids:
        if ward in grouped:
            grouped[ward]["latitude"] = lat
            grouped[ward]["longitude"] = lng

    result = sorted(grouped.values(), key=lambda h: h["total"], reverse=True)
    for h in result:
        h["categories"] = [
            {"category": c, "count": n} for c, n in sorted(h["categories"].items(), key=lambda kv: -kv[1])
        ]
    return result


async def team_performance(db: AsyncSession, municipality_id: int | None = None) -> list[dict]:
    stmt = select(Team).options(selectinload(Team.reports))
    if municipality_id:
        stmt = stmt.where(Team.municipality_id == municipality_id)
    teams = (await db.execute(stmt)).scalars().all()
    result = []
    for team in teams:
        total = len(team.reports)
        if total == 0:
            result.append({
                "team_id": team.id, "team": team.name, "department": team.department,
                "total_tasks": 0, "open_tasks": 0, "completed_tasks": 0, "overdue_tasks": 0,
                "avg_resolution_seconds": 0,
            })
            continue
        open_tasks = sum(1 for r in team.reports if r.status not in TERMINAL_STATUSES)
        completed = sum(1 for r in team.reports if r.status in RESOLVED_STATUSES)
        overdue = sum(1 for r in team.reports if r.sla_due_at and r.resolved_at is None and r.sla_due_at < datetime.now(timezone.utc))
        resolutions = [r for r in team.reports if r.resolved_at]
        avg_seconds = (
            sum((r.resolved_at - r.created_at).total_seconds() for r in resolutions) / len(resolutions)
            if resolutions else 0
        )
        result.append({
            "team_id": team.id, "team": team.name, "department": team.department,
            "total_tasks": total, "open_tasks": open_tasks, "completed_tasks": completed,
            "overdue_tasks": overdue, "avg_resolution_seconds": round(avg_seconds, 1),
        })
    return sorted(result, key=lambda t: t["open_tasks"], reverse=True)


async def recent_reports(db: AsyncSession, limit: int = 8, municipality_id: int | None = None) -> list[Report]:
    stmt = select(Report).options(*report_load_options())
    if municipality_id:
        stmt = stmt.where(Report.municipality_id == municipality_id)
    stmt = stmt.order_by(Report.created_at.desc()).limit(limit)
    return list((await db.execute(stmt)).scalars().all())