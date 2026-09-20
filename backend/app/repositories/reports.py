from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import ReportStatus, UserRole
from app.db.models.team import TeamMember
from app.db.models.user import User
from app.db.models.report import Report
from app.services.serializers import report_load_options


async def get_report(db: AsyncSession, report_id: int) -> Report | None:
    """Load a report with all serializer dependencies eager-loaded (async-safe)."""
    result = await db.execute(
        select(Report)
        .options(*report_load_options())
        .where(Report.id == report_id)
        .execution_options(populate_existing=True)
    )
    return result.scalars().first()


async def find_team_members(db: AsyncSession, team_id: int) -> list[int]:
    result = await db.execute(select(TeamMember.user_id).where(TeamMember.team_id == team_id))
    return list(result.scalars().all())


async def find_admins(db: AsyncSession) -> list[User]:
    result = await db.execute(select(User).where(User.role == UserRole.ADMIN.value))
    return list(result.scalars().all())


async def team_open_workload(db: AsyncSession, team_id: int) -> int:
    terminal = {ReportStatus.VERIFIED.value, ReportStatus.CANCELLED.value, ReportStatus.REJECTED.value}
    result = await db.execute(
        select(Report.id).where(
            Report.assigned_team_id == team_id,
            Report.status.notin_(list(terminal)),
        )
    )
    return len(result.scalars().all())