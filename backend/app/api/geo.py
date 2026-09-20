from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from app.core.auth import get_current_user
from app.db.models.user import User
from app.services.geolocation import nearest_ward

router = APIRouter(prefix="/geo", tags=["geo"])


@router.get("/ward", summary="Derive the nearest ward for a coordinate (approximation)")
async def ward_from_coordinates(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    user: User = Depends(get_current_user),
) -> dict:
    return {
        "ward": nearest_ward(latitude, longitude),
        "source": "nearest ward centroid (approximation)",
        "latitude": latitude,
        "longitude": longitude,
    }