"""Helpers for the CivicOS backend test suite."""

from __future__ import annotations

import httpx

from app.core.enums import TeamStatus, UserRole
from app.core.security import hash_password
from app.db.models.municipality import Municipality
from app.db.models.team import Team, TeamMember
from app.db.models.user import User
from app.db.session import async_session_factory


async def seed_municipality() -> int:
    async with async_session_factory() as session:
        existing = (await session.execute(
            __import__("sqlalchemy").select(Municipality).limit(1)
        )).scalar_one_or_none()
        if existing:
            return existing.id
        muni = Municipality(name="Test City", code="TEST", country="IN", ward_count=6)
        session.add(muni)
        await session.commit()
        return muni.id


async def make_user(
    email: str,
    role: UserRole = UserRole.CITIZEN,
    full_name: str | None = None,
    ward: str = "Ward 1",
    password: str = "testpass1234",
) -> User:
    muni_id = await seed_municipality()
    async with async_session_factory() as session:
        user = User(
            email=email,
            password_hash=hash_password(password),
            full_name=full_name or f"{role.value.title()} User",
            role=role.value,
            ward=ward,
            municipality_id=muni_id,
            is_active=True,
        )
        session.add(user)
        await session.flush()
        uid = user.id
        await session.commit()
        return await get_user_by_id(uid)


async def get_user_by_id(uid: int) -> User:
    from sqlalchemy import select

    async with async_session_factory() as session:
        return (await session.execute(select(User).where(User.id == uid))).scalar_one()


async def make_team(
    name: str = "Environmental Team 04",
    department: str = "ENVIRONMENTAL_SAFETY",
    capacity: int = 8,
    supported_categories: list[str] | None = None,
    wards: list[str] | None = None,
    lead: User | None = None,
) -> Team:
    muni_id = await seed_municipality()
    async with async_session_factory() as session:
        team = Team(
            name=name,
            department=department,
            municipality_id=muni_id,
            capacity=capacity,
            status=TeamStatus.ACTIVE.value,
            supported_categories=supported_categories or [
                "WASTE", "AIR_POLLUTION", "WATER_DRAINAGE", "GREEN_SPACE",
                "ENVIRONMENTAL_HAZARD", "ROAD_OBSTRUCTION", "PUBLIC_INFRASTRUCTURE", "OTHER",
            ],
            wards=wards or [f"Ward {i}" for i in range(1, 7)],
        )
        session.add(team)
        await session.flush()
        if lead is not None:
            session.add(TeamMember(team_id=team.id, user_id=lead.id, is_lead=True))
        tid = team.id
        await session.commit()
        return await get_team_by_id(tid)


async def get_team_by_id(tid: int) -> Team:
    from sqlalchemy import select

    async with async_session_factory() as session:
        return (await session.execute(select(Team).where(Team.id == tid))).scalar_one()


async def add_member_to_team(team_id: int, user: User) -> None:
    async with async_session_factory() as session:
        session.add(TeamMember(team_id=team_id, user_id=user.id, is_lead=False))
        await session.commit()


async def token_for(client: httpx.AsyncClient, email: str, password: str = "testpass1234") -> str:
    resp = await client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


async def register_citizen(client: httpx.AsyncClient, email: str, password: str = "testpass1234", ward: str = "Ward 3") -> str:
    resp = await client.post("/api/auth/register", json={
        "email": email,
        "password": password,
        "full_name": "Test Citizen",
        "ward": ward,
    })
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def valid_waste_details() -> dict:
    return {
        "waste_type": "Construction debris",
        "size": "Large",
        "blocking_road": "No",
        "blocking_sidewalk": "No",
        "blocking_drainage": "No",
        "near_school": "No",
        "near_hospital": "No",
        "near_water": "No",
        "duration": "1-3 days",
    }