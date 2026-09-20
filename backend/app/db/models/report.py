from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import (
    PhotoKind,
    PriorityLevel,
    ReportStatus,
    VerificationStatus,
)
from app.db.base import Base, TimestampMixin


class Report(Base, TimestampMixin):
    __tablename__ = "reports"
    __table_args__ = (
        Index("ix_reports_status", "status"),
        Index("ix_reports_category", "category"),
        Index("ix_reports_priority_level", "priority_level"),
        Index("ix_reports_created_at", "created_at"),
        Index("ix_reports_lat_lng", "latitude", "longitude"),
        Index("ix_reports_assigned_team", "assigned_team_id"),
        Index("ix_reports_municipality", "municipality_id"),
        Index("ix_reports_ward", "ward"),
        Index("ix_reports_duplicate_of", "duplicate_of_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    municipality_id: Mapped[int] = mapped_column(ForeignKey("municipalities.id"), nullable=False)

    category: Mapped[str] = mapped_column(String(40), nullable=False)
    subcategory: Mapped[str | None] = mapped_column(String(80), nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    details: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)

    latitude: Mapped[float] = mapped_column(Float, nullable=True)
    longitude: Mapped[float] = mapped_column(Float, nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ward: Mapped[str | None] = mapped_column(String(60), nullable=True)

    severity: Mapped[str | None] = mapped_column(String(20), nullable=True)
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default=ReportStatus.REPORTED.value
    )
    priority_score: Mapped[int] = mapped_column(Integer, default=0)
    priority_level: Mapped[str] = mapped_column(
        String(20), nullable=False, default=PriorityLevel.LOW.value
    )
    priority_reasons: Mapped[list] = mapped_column(JSONB, default=list)

    reported_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    assigned_team_id: Mapped[int | None] = mapped_column(ForeignKey("teams.id"), nullable=True)

    # Duplicate incident grouping: NULL = lead report; set = member of a group
    # whose lead is referenced here.
    duplicate_of_id: Mapped[int | None] = mapped_column(
        ForeignKey("reports.id", ondelete="SET NULL"), nullable=True
    )

    sla_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    response_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    resolution_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    resolved_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    internal_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    is_seed: Mapped[bool] = mapped_column(Boolean, default=False)

    municipality = relationship("Municipality", back_populates="reports")
    reporter = relationship("User", back_populates="reports", foreign_keys=[reported_by])
    resolver = relationship("User", foreign_keys=[resolved_by])
    assigned_team = relationship("Team", back_populates="reports", foreign_keys=[assigned_team_id])
    photos = relationship(
        "ReportPhoto", back_populates="report", cascade="all, delete-orphan", order_by="ReportPhoto.id"
    )
    status_history = relationship(
        "ReportStatusHistory",
        back_populates="report",
        cascade="all, delete-orphan",
        order_by="ReportStatusHistory.created_at",
    )
    verifications = relationship("ReportVerification", back_populates="report")

    duplicate_of = relationship(
        "Report", remote_side=[id], backref="duplicates", foreign_keys=[duplicate_of_id]
    )


class ReportPhoto(Base, TimestampMixin):
    __tablename__ = "report_photos"

    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id"), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), default=PhotoKind.BEFORE.value)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    content_type: Mapped[str | None] = mapped_column(String(80), nullable=True)
    size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    uploaded_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    report = relationship("Report", back_populates="photos")


class ReportStatusHistory(Base):
    __tablename__ = "report_status_history"
    __table_args__ = (Index("ix_status_history_report", "report_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id"), nullable=False)
    old_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    new_status: Mapped[str] = mapped_column(String(30), nullable=False)
    changed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    report = relationship("Report", back_populates="status_history")


class ReportVerification(Base, TimestampMixin):
    __tablename__ = "report_verifications"
    __table_args__ = (Index("ix_verification_report", "report_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id"), nullable=False)
    citizen_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), default=VerificationStatus.PENDING.value, nullable=False
    )
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    report = relationship("Report", back_populates="verifications")
    citizen = relationship("User", back_populates="verifications")