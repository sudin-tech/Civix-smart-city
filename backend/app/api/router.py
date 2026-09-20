from __future__ import annotations

from fastapi import APIRouter

from app.api import (
    air_quality,
    alerts,
    auth,
    dashboard,
    geo,
    health,
    reports,
    teams,
    users,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(reports.router)
api_router.include_router(teams.router)
api_router.include_router(alerts.router)
api_router.include_router(dashboard.router)
api_router.include_router(air_quality.router)
api_router.include_router(geo.router)