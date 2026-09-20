from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.db.session import get_db
from app.services.external_data import get_air_quality, get_weather

router = APIRouter(tags=["environmental"])


@router.get("/air-quality", summary="Current air quality (live or estimate)")
async def air_quality(
    latitude: float | None = None,
    longitude: float | None = None,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await get_air_quality(db, latitude, longitude)


@router.get("/weather", summary="Current weather (live or estimate)")
async def weather(
    latitude: float | None = None,
    longitude: float | None = None,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await get_weather(latitude, longitude)