from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, require_roles
from app.core.enums import UserRole
from app.db.models.team import Team, TeamMember
from app.db.models.user import User
from app.db.session import get_db
from app.services.serializers import report_load_options, report_summary, team_ids_for_user, team_workload

router = APIRouter(prefix="/teams", tags=["teams"])


async def serialize_team(db: AsyncSession, team: Team) -> dict:
    workload = await team_workload(db, team.id)
    member_rows = (await db.execute(
        select(User.id, User.full_name, User.email, TeamMember.is_lead)
        .join(TeamMember, TeamMember.user_id == User.id)
        .where(TeamMember.team_id == team.id)
    )).all()
    return {
        "id": team.id,
        "name": team.name,
        "department": team.department,
        "supported_categories": team.supported_categories,
        "wards": team.wards,
        "capacity": team.capacity,
        "status": team.status,
        "workload": workload,
        "availability": max(0, team.capacity - workload),
        "members": [
            {"id": uid, "full_name": name, "email": email, "is_lead": is_lead}
            for uid, name, email, is_lead in member_rows
        ],
        "is_seed": team.is_seed,
    }


@router.get("", summary="List municipal response teams")
async def list_teams(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Team).order_by(Team.id)
    teams = (await db.execute(stmt)).scalars().all()
    return [await serialize_team(db, t) for t in teams]


@router.get("/my", summary="Teams of the current user")
async def my_teams(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    team_ids = await team_ids_for_user(db, user.id)
    if not team_ids:
        return []
    teams = (await db.execute(select(Team).where(Team.id.in_(team_ids)).order_by(Team.id))).scalars().all()
    return [await serialize_team(db, t) for t in teams]


@router.get("/{team_id}", summary="Team detail")
async def team_detail(
    team_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    team = await db.get(Team, team_id)
    if team is None:
        raise HTTPException(status_code=404, detail="Team not found.")
    return await serialize_team(db, team)


@router.get("/{team_id}/tasks", summary="Reports assigned to a team")
async def team_tasks(
    team_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    team = await db.get(Team, team_id)
    if team is None:
        raise HTTPException(status_code=404, detail="Team not found.")
    if user.role == UserRole.TEAM_MEMBER.value:
        my_team_ids = await team_ids_for_user(db, user.id)
        if team_id not in my_team_ids:
            raise HTTPException(status_code=403, detail="You can only view your own teams.")
    from app.db.models.report import Report

    rows = (await db.execute(
        select(Report).options(*report_load_options())
        .where(Report.assigned_team_id == team_id)
        .order_by(Report.created_at.desc())
    )).scalars().all()
    return [report_summary(r) for r in rows]