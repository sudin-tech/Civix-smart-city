from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user
from app.core.enums import UserRole
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models.municipality import Municipality
from app.db.models.team import TeamMember
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserOut

logger = logging.getLogger("civicos.auth")
router = APIRouter(prefix="/auth", tags=["auth"])


async def default_municipality(db: AsyncSession) -> Municipality:
    result = await db.execute(select(Municipality).order_by(Municipality.id).limit(1))
    municipality = result.scalar_one_or_none()
    if municipality is None:
        municipality = Municipality(name="Kathmandu", code="KMC", country="Nepal", ward_count=8)
        db.add(municipality)
        await db.flush()
        await db.commit()
    return municipality


async def serialize_user(db: AsyncSession, user: User) -> UserOut:
    municipality_name = None
    if user.municipality_id:
        municipality = await db.get(Municipality, user.municipality_id)
        municipality_name = municipality.name if municipality else None
    team_result = await db.execute(select(TeamMember.team_id).where(TeamMember.user_id == user.id))
    team_ids = list(team_result.scalars().all())
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        role=user.role,
        ward=user.ward,
        municipality_id=user.municipality_id,
        municipality_name=municipality_name,
        team_ids=team_ids,
        is_seed=user.is_seed,
    )


@router.post("/register", response_model=TokenResponse, summary="Register a citizen account")
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    existing = (await db.execute(select(User).where(User.email == payload.email.lower()))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    municipality = await default_municipality(db)

    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        phone=payload.phone,
        role=UserRole.CITIZEN.value,
        municipality_id=municipality.id,
        ward=payload.ward,
        is_active=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    logger.info("New citizen registered: %s", user.email)

    token = create_access_token(str(user.id), user.role, extra={"email": user.email})
    return TokenResponse(access_token=token, user=await serialize_user(db, user))


@router.post("/login", response_model=TokenResponse, summary="Log in and receive a JWT")
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    user = (await db.execute(select(User).where(User.email == payload.email.lower()))).scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        logger.warning("Failed login attempt for %s", payload.email)
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account is deactivated.")

    token = create_access_token(str(user.id), user.role, extra={"email": user.email})
    return TokenResponse(access_token=token, user=await serialize_user(db, user))


@router.get("/me", response_model=UserOut, summary="Current authenticated user")
async def me(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> UserOut:
    return await serialize_user(db, user)