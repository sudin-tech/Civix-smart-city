from __future__ import annotations

from fastapi import APIRouter

from app.core.config import settings

router = APIRouter(tags=["health"])


@router.get("/health", summary="Service health check")
async def health() -> dict:
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "demo_mode": settings.DEMO_MODE,
    }