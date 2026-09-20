from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.db.models.environment import Notification
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.auth import NotificationOut

router = APIRouter(prefix="/users", tags=["users"])


@router.get(
    "/me/notifications",
    response_model=list[NotificationOut],
    summary="My in-app notifications",
)
async def my_notifications(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    unread_only: bool = False,
):
    stmt = select(Notification).where(Notification.user_id == user.id)
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
    stmt = stmt.order_by(Notification.created_at.desc()).limit(50)
    rows = (await db.execute(stmt)).scalars().all()
    return [
        NotificationOut(
            id=n.id,
            type=n.type,
            title=n.title,
            body=n.body,
            link=n.link,
            is_read=n.is_read,
            report_id=n.report_id,
            created_at=n.created_at,
        )
        for n in rows
    ]


@router.get("/me/notifications/unread-count", response_model=int, summary="Unread notifications count")
async def unread_count(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import func

    result = await db.execute(
        select(func.count(Notification.id)).where(
            Notification.user_id == user.id,
            Notification.is_read.is_(False),
        )
    )
    return int(result.scalar() or 0)


@router.post("/me/notifications/{notification_id}/read", response_model=dict, summary="Mark notification read")
async def mark_read(
    notification_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    notification = await db.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Notification not found.")
    notification.is_read = True
    await db.commit()
    return {"message": "ok"}