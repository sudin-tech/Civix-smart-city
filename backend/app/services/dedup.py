"""Duplicate incident grouping.

Reports describing the same incident are kept as separate rows so that each
citizen's submission, photos and notification/email trail stay intact, but are
flagged as members of a single "lead" report. Moderation surfaces (admin queue,
dashboard KPIs) treat a group as ONE incident, while analytics and hotspots
still count every raw report so hotspot volume is not eroded by grouping.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import ReportStatus
from app.db.models.report import Report
from app.services.geolocation import haversine_km

DUPLICATE_RADIUS_KM = 0.2
DUPLICATE_WINDOW = timedelta(days=7)

# A closed incident must not absorb fresh reports about a new occurrence.
CLOSED_STATUSES = (
    ReportStatus.RESOLVED.value,
    ReportStatus.VERIFIED.value,
    ReportStatus.CANCELLED.value,
    ReportStatus.REJECTED.value,
)


async def find_duplicate_lead(
    db: AsyncSession,
    *,
    category: str,
    latitude: float | None,
    longitude: float | None,
    created_at: datetime | None = None,
    exclude_id: int | None = None,
) -> Report | None:
    """Return the closest open lead report a new submission duplicates, if any.

    Only reports in the same category, still open, submitted within the
    duplicate window and within the radius of a lead are considered. The
    nearest such report wins; ties favour the earliest submission.
    """
    if latitude is None or longitude is None:
        return None

    now = created_at or datetime.now(timezone.utc)
    stmt = (
        select(Report)
        .where(
            Report.category == category,
            Report.duplicate_of_id.is_(None),
            Report.status.notin_(CLOSED_STATUSES),
            Report.latitude.is_not(None),
            Report.longitude.is_not(None),
            Report.created_at >= now - DUPLICATE_WINDOW,
        )
        .order_by(Report.created_at)
    )
    if exclude_id is not None:
        stmt = stmt.where(Report.id != exclude_id)
    candidates = (await db.execute(stmt)).scalars().all()

    best: Report | None = None
    best_distance: float | None = None
    for candidate in candidates:
        distance = haversine_km(
            latitude, longitude, candidate.latitude, candidate.longitude
        )
        if distance > DUPLICATE_RADIUS_KM:
            continue
        if best is None or distance < best_distance:
            best, best_distance = candidate, distance
    return best


async def incident_group(
    db: AsyncSession, report: Report
) -> tuple[Report, list[Report]]:
    """Return (lead, other_members) for any report that belongs to a group."""
    lead_id = report.duplicate_of_id or report.id
    members = (
        (await db.execute(
            select(Report).where(
                (Report.id == lead_id) | (Report.duplicate_of_id == lead_id)
            )
        ))
        .scalars()
        .all()
    )
    lead = next(member for member in members if member.id == lead_id)
    return lead, [member for member in members if member.id != lead_id]