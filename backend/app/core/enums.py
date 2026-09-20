from __future__ import annotations

import enum


class StrEnum(str, enum.Enum):
    def __str__(self) -> str:  # pragma: no cover - trivial
        return self.value


class UserRole(StrEnum):
    CITIZEN = "CITIZEN"
    ADMIN = "ADMIN"
    TEAM_MEMBER = "TEAM_MEMBER"


class ReportStatus(StrEnum):
    REPORTED = "REPORTED"
    ASSIGNED = "ASSIGNED"
    ACCEPTED = "ACCEPTED"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"
    REASSIGNMENT_REQUESTED = "REASSIGNMENT_REQUESTED"
    CANCELLED = "CANCELLED"


class ReportCategory(StrEnum):
    WASTE = "WASTE"
    WATER_DRAINAGE = "WATER_DRAINAGE"
    AIR_POLLUTION = "AIR_POLLUTION"
    GREEN_SPACE = "GREEN_SPACE"
    ENVIRONMENTAL_HAZARD = "ENVIRONMENTAL_HAZARD"
    ROAD_OBSTRUCTION = "ROAD_OBSTRUCTION"
    PUBLIC_INFRASTRUCTURE = "PUBLIC_INFRASTRUCTURE"
    OTHER = "OTHER"


class PriorityLevel(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class Severity(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class VerificationStatus(StrEnum):
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    DISPUTED = "DISPUTED"


class TeamStatus(StrEnum):
    ACTIVE = "ACTIVE"
    BUSY = "BUSY"
    INACTIVE = "INACTIVE"


class PhotoKind(StrEnum):
    BEFORE = "BEFORE"
    AFTER = "AFTER"
    EVIDENCE = "EVIDENCE"


class AlertSeverity(StrEnum):
    INFO = "INFO"
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class AlertCategory(StrEnum):
    GENERAL = "GENERAL"
    AIR_QUALITY = "AIR_QUALITY"
    FLOOD = "FLOOD"
    WEATHER = "WEATHER"
    LANDSLIDE = "LANDSLIDE"


class NotificationType(StrEnum):
    STATUS_CHANGE = "STATUS_CHANGE"
    ASSIGNMENT = "ASSIGNMENT"
    RESOLUTION = "RESOLUTION"
    VERIFICATION = "VERIFICATION"
    SLA_BREACH = "SLA_BREACH"
    ALERT = "ALERT"
    SYSTEM = "SYSTEM"