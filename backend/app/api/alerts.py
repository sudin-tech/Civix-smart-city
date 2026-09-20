from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, require_roles
from app.core.enums import NotificationType, ReportStatus, UserRole
from app.core.security import hash_password
from app.db.models.alert import EnvironmentalAlert
from app.db.models.report import Report
from app.db.models.team import TeamMember
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.report import AlertCreate
from app.services import notifications
from app.services.serializers import iso

router = APIRouter(prefix="/alerts", tags=["alerts"])


def serialize_alert(alert: EnvironmentalAlert) -> dict:
    now = datetime.now(timezone.utc)
    return {
        "id": alert.id,
        "title": alert.title,
        "message": alert.message,
        "severity": alert.severity,
        "category": alert.category,
        "latitude": alert.latitude,
        "longitude": alert.longitude,
        "ward": alert.ward,
        "start_at": iso(alert.start_at),
        "expires_at": iso(alert.expires_at),
        "created_by": alert.created_by,
        "is_active": alert.is_active and (alert.expires_at is None or alert.expires_at > now),
        "created_at": iso(alert.created_at),
        "is_seed": alert.is_seed,
    }


@router.get("", summary="Active environmental alerts (public)")
async def list_alerts(
    current: bool = True,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    stmt = select(EnvironmentalAlert)
    if current:
        stmt = stmt.where(
            EnvironmentalAlert.is_active.is_(True),
            (EnvironmentalAlert.expires_at.is_(None)) | (EnvironmentalAlert.expires_at > now),
        )
    stmt = stmt.order_by(EnvironmentalAlert.created_at.desc())
    alerts = (await db.execute(stmt)).scalars().all()
    return [serialize_alert(a) for a in alerts]


@router.post("", summary="Issue an authority environmental alert (admin)", status_code=201)
async def create_alert(
    payload: AlertCreate,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    expires_at = None
    if payload.expires_at:
        try:
            expires_at = datetime.fromisoformat(payload.expires_at.replace("Z", "+00:00"))
        except ValueError:
            raise HTTPException(status_code=422, detail="expires_at must be ISO 8601.")

    alert = EnvironmentalAlert(
        municipality_id=admin.municipality_id,
        title=payload.title,
        message=payload.message,
        severity=payload.severity.value,
        category=payload.category.value,
        latitude=payload.latitude,
        longitude=payload.longitude,
        ward=payload.ward,
        start_at=datetime.now(timezone.utc),
        expires_at=expires_at,
        created_by=admin.id,
        is_active=True,
    )
    db.add(alert)
    await db.commit()
    await db.refresh(alert)

    filters = [User.role == UserRole.CITIZEN.value, User.is_active.is_(True)]
    if admin.municipality_id is not None:
        filters.append(User.municipality_id == admin.municipality_id)
    citizens = (await db.execute(select(User.id).where(*filters))).scalars().all()
    for citizen_id in citizens:
        await notifications.notify(
            db,
            user_id=citizen_id,
            type=NotificationType.ALERT.value,
            title=payload.title,
            body=payload.message,
            link="/citizen",
        )
    if citizens:
        await db.commit()

    return serialize_alert(alert)


@router.patch("/{alert_id}", summary="Deactivate / reactivate an alert (admin)")
async def update_alert(
    alert_id: int,
    is_active: bool,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    alert = await db.get(EnvironmentalAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail="Alert not found.")
    alert.is_active = is_active
    await db.commit()
    return serialize_alert(alert)


@router.delete("/{alert_id}", summary="Delete an alert (admin)")
async def delete_alert(
    alert_id: int,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    alert = await db.get(EnvironmentalAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail="Alert not found.")
    await db.delete(alert)
    await db.commit()
    return {"message": "Alert deleted."}