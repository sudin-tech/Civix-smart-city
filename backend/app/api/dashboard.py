from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_roles
from app.core.enums import UserRole
from app.db.models.report import Report
from app.db.models.team import Team
from app.db.models.user import User
from app.db.session import get_db
from app.services import analytics
from app.services.external_data import get_air_quality, get_weather
from app.services.serializers import report_summary, team_workload
from app.api.alerts import serialize_alert

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/metrics", summary="Operational KPI metrics (from database)")
async def metrics(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    return await analytics.dashboard_metrics(db, admin.municipality_id)


@router.get("/recent-reports", summary="Most recent reports")
async def recent(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
    limit: int = 8,
):
    reports = await analytics.recent_reports(db, limit=min(limit, 30), municipality_id=admin.municipality_id)
    return [report_summary(r) for r in reports]


@router.get("/hotspots", summary="Recurring environmental hotspots by ward")
async def hotspots(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    return await analytics.hotspots(db, admin.municipality_id)


@router.get("/team-performance", summary="Team performance overview")
async def team_performance(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    return await analytics.team_performance(db, admin.municipality_id)


@router.get("/category-breakdown", summary="Reports grouped by category")
async def category_breakdown(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    return await analytics.reports_by_category(db, admin.municipality_id)


@router.get("/ward-breakdown", summary="Reports grouped by ward")
async def ward_breakdown(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    return await analytics.reports_by_ward(db, admin.municipality_id)


@router.get("/environmental-impact", summary="Environmental impact proxies")
async def impact(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    metrics = await analytics.dashboard_metrics(db, admin.municipality_id)
    categories = await analytics.reports_by_category(db, admin.municipality_id)
    category_counts = {c["category"]: c["count"] for c in categories}
    return {
        "note": "Operational and estimated environmental outcome proxies, calculated from report records.",
        "operational": {
            "environmental_incidents_resolved": metrics["verified_reports"],
            "resolved_today": metrics["resolved_today"],
            "open_incidents": metrics["open_reports"],
        },
        "estimates": {
            "open_burning_incidents": category_counts.get("AIR_POLLUTION", 0),
            "waste_incidents_cleared": category_counts.get("WASTE", 0),
            "drainage_problems_resolved": category_counts.get("WATER_DRAINAGE", 0),
        },
        "avg_resolution_seconds": metrics["avg_resolution_seconds"],
    }


@router.get("/environmental-snapshot", summary="AQI + weather + alerts snapshot (public)")
async def environmental_snapshot(
    user: User = Depends(require_roles(UserRole.CITIZEN, UserRole.ADMIN, UserRole.TEAM_MEMBER)),
    db: AsyncSession = Depends(get_db),
    latitude: float | None = None,
    longitude: float | None = None,
):
    from datetime import datetime, timezone

    from app.db.models.alert import EnvironmentalAlert

    aqi = await get_air_quality(db, latitude, longitude)
    weather = await get_weather(latitude, longitude)
    now = datetime.now(timezone.utc)
    rows = (await db.execute(
        select(EnvironmentalAlert)
        .where(
            EnvironmentalAlert.is_active.is_(True),
            (EnvironmentalAlert.expires_at.is_(None)) | (EnvironmentalAlert.expires_at > now),
        )
        .order_by(EnvironmentalAlert.created_at.desc())
        .limit(5)
    )).scalars().all()
    return {
        "air_quality": aqi,
        "weather": weather,
        "alerts": [serialize_alert(a) for a in rows],
        "generated_at": now,
    }