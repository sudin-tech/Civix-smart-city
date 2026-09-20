from __future__ import annotations

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin


class Municipality(Base, TimestampMixin):
    __tablename__ = "municipalities"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    code: Mapped[str] = mapped_column(String(40), nullable=False, unique=True)
    country: Mapped[str | None] = mapped_column(String(80), nullable=True)
    ward_count: Mapped[int] = mapped_column(default=1)

    users = relationship("User", back_populates="municipality")
    teams = relationship("Team", back_populates="municipality")
    reports = relationship("Report", back_populates="municipality")
    alerts = relationship("EnvironmentalAlert", back_populates="municipality")