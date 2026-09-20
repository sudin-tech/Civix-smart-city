from __future__ import annotations

from sqlalchemy import Boolean, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import TeamStatus
from app.db.base import Base, TimestampMixin


class Team(Base, TimestampMixin):
    __tablename__ = "teams"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    department: Mapped[str] = mapped_column(String(120), nullable=False)
    municipality_id: Mapped[int] = mapped_column(ForeignKey("municipalities.id"), nullable=False)
    supported_categories: Mapped[list] = mapped_column(JSONB, default=list)
    wards: Mapped[list] = mapped_column(JSONB, default=list)
    capacity: Mapped[int] = mapped_column(Integer, default=10)
    status: Mapped[str] = mapped_column(String(20), default=TeamStatus.ACTIVE.value)
    is_seed: Mapped[bool] = mapped_column(Boolean, default=False)

    municipality = relationship("Municipality", back_populates="teams")
    members = relationship("TeamMember", back_populates="team", cascade="all, delete-orphan")
    reports = relationship(
        "Report", back_populates="assigned_team", foreign_keys="Report.assigned_team_id"
    )


class TeamMember(Base):
    __tablename__ = "team_members"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id"), nullable=False)
    is_lead: Mapped[bool] = mapped_column(Boolean, default=False)

    user = relationship("User", back_populates="team_memberships")
    team = relationship("Team", back_populates="members")