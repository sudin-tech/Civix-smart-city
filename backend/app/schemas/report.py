from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field

from app.core.enums import AlertCategory, AlertSeverity


class ReportCreate(BaseModel):
    category: str
    description: str = Field(min_length=5, max_length=5000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    address: str | None = Field(default=None, max_length=255)
    ward: str | None = Field(default=None, max_length=60)
    severity: str | None = None
    details: dict[str, Any] = Field(default_factory=dict)


class AssignRequest(BaseModel):
    team_id: int
    note: str | None = Field(default=None, max_length=300)


class StatusChangeRequest(BaseModel):
    new_status: str
    note: str | None = Field(default=None, max_length=300)
    resolution_note: str | None = Field(default=None, max_length=5000)


class VerifyRequest(BaseModel):
    approved: bool
    note: str | None = Field(default=None, max_length=300)


class InternalNoteRequest(BaseModel):
    note: str = Field(min_length=1, max_length=5000)


class AlertCreate(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=5, max_length=5000)
    severity: AlertSeverity = AlertSeverity.INFO
    category: AlertCategory = AlertCategory.GENERAL
    latitude: float | None = None
    longitude: float | None = None
    ward: str | None = Field(default=None, max_length=60)
    expires_at: str | None = Field(default=None, description="ISO 8601 datetime")


class AlertResolve(BaseModel):
    is_active: bool = True