from __future__ import annotations

from app.db.models.environment import Notification
from app.db.models.report import Report


async def notify(
    db,
    *,
    user_id: int,
    type: str,
    title: str,
    body: str,
    link: str | None = None,
    report_id: int | None = None,
) -> Notification:
    notification = Notification(
        user_id=user_id,
        report_id=report_id,
        type=type,
        title=title,
        body=body,
        link=link,
        is_read=False,
    )
    db.add(notification)
    return notification