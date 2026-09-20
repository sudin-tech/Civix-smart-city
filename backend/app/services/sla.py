"""SLA handling.

SLA targets are derived from priority level and exposed to the UI; a
municipality can override them in production.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.core.config import settings


def sla_hours_for(priority_level: str) -> int:
    return settings.sla_hours.get(priority_level, 72)


def compute_sla_due_at(created_at: datetime, priority_level: str) -> datetime:
    return created_at + timedelta(hours=sla_hours_for(priority_level))


def sla_remaining(sla_due_at: datetime | None) -> timedelta | None:
    if sla_due_at is None:
        return None
    return sla_due_at - datetime.now(timezone.utc)


def is_overdue(sla_due_at: datetime | None) -> bool:
    remaining = sla_remaining(sla_due_at)
    return remaining is not None and remaining.total_seconds() <= 0