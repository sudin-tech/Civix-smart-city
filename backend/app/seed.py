"""Idempotent development seed for CivicOS.

Usage:
    python -m app.seed                # seed only if empty
    python -m app.seed --reset        # wipe all data and reseed fresh

All seeded records are marked is_seed=True.
"""

from __future__ import annotations

import asyncio
import io
import sys
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.enums import (
    AlertCategory,
    ReportCategory,
    ReportStatus,
    TeamStatus,
    UserRole,
    VerificationStatus,
)
from app.core.security import hash_password
from app.db.models.alert import EnvironmentalAlert
from app.db.models.environment import AirQualitySnapshot, Notification
from app.db.models.municipality import Municipality
from app.db.models.report import Report, ReportPhoto, ReportStatusHistory, ReportVerification
from app.db.models.team import Team, TeamMember
from app.db.models.user import User
from app.services.priority import calculate_priority
from app.services.sla import compute_sla_due_at

DEMO_PASSWORD = settings.SEED_PASSWORD or "demo1234"
NOW = datetime.now(timezone.utc)

# Base coordinates for Kathmandu Valley (27.7172, 85.3240).
BASE_LAT, BASE_LNG = 27.7172, 85.3240


def ward_shift(index: int) -> tuple[float, float]:
    offsets = [
        (0.0, 0.0), (0.012, -0.015), (-0.014, 0.010), (0.009, 0.020),
        (-0.022, -0.018), (0.018, -0.032), (-0.005, 0.026), (0.026, 0.012),
        (-0.030, 0.004), (0.004, -0.026), (-0.016, -0.008), (0.015, 0.030),
        (-0.025, 0.018), (0.021, -0.008), (-0.010, -0.034), (0.030, -0.016),
        (-0.018, 0.030), (0.000, -0.006),
    ]
    dlat, dlng = offsets[index % len(offsets)]
    return round(BASE_LAT + dlat, 6), round(BASE_LNG + dlng, 6)


def days_ago(days: float) -> datetime:
    return NOW - timedelta(days=days)


def hours_ago(hours: float) -> datetime:
    return NOW - timedelta(hours=hours)


def make_png(rgb: tuple[int, int, int], size: tuple[int, int] = (420, 300)) -> bytes:
    from PIL import Image

    img = Image.new("RGB", size, rgb)
    for y in range(0, size[1], 30):
        for x in range(0, size[0], 30):
            if (x // 30 + y // 30) % 2 == 0:
                img.paste(tuple(min(255, c + 18) for c in rgb), (x, y, x + 30, y + 30))
    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


TEAMS: list[dict] = [
    {
        "name": "Environmental Team 04",
        "department": "Environment Department",
        "categories": [ReportCategory.WASTE.value, ReportCategory.GREEN_SPACE.value,
                       ReportCategory.ENVIRONMENTAL_HAZARD.value],
        "wards": ["Ward 1", "Ward 2", "Ward 3", "Ward 4"],
        "capacity": 10,
        "members": [("team@civicos.dev", "Team Member", "Environmental Team 04")],
    },
    {
        "name": "Waste Collection Team",
        "department": "Solid Waste Management",
        "categories": [ReportCategory.WASTE.value, ReportCategory.OTHER.value],
        "wards": ["Ward 1", "Ward 2", "Ward 5", "Ward 6"],
        "capacity": 10,
        "members": [("waste@civicos.dev", "Waste Crew Lead", "Waste Collection Team")],
    },
    {
        "name": "Water & Drainage Team",
        "department": "Water Supply & Drainage",
        "categories": [ReportCategory.WATER_DRAINAGE.value, ReportCategory.ENVIRONMENTAL_HAZARD.value],
        "wards": ["Ward 1", "Ward 3", "Ward 7", "Ward 8"],
        "capacity": 10,
        "members": [("water@civicos.dev", "Drainage Officer", "Water & Drainage Team")],
    },
    {
        "name": "Green Space Team",
        "department": "Parks & Public Spaces",
        "categories": [ReportCategory.GREEN_SPACE.value, ReportCategory.WASTE.value],
        "wards": ["Ward 2", "Ward 4", "Ward 6"],
        "capacity": 10,
        "members": [("greenspace@civicos.dev", "Parks Officer", "Green Space Team")],
    },
    {
        "name": "Emergency Response Team",
        "department": "Municipal Operations",
        "categories": [ReportCategory.ENVIRONMENTAL_HAZARD.value,
                       ReportCategory.AIR_POLLUTION.value, ReportCategory.ROAD_OBSTRUCTION.value],
        "wards": ["Ward 1", "Ward 2", "Ward 3", "Ward 4", "Ward 5", "Ward 6", "Ward 7", "Ward 8"],
        "capacity": 10,
        "members": [("emergency@civicos.dev", "Response Officer", "Emergency Response Team")],
    },
    {
        "name": "Road Response Team",
        "department": "Public Works",
        "categories": [ReportCategory.ROAD_OBSTRUCTION.value,
                       ReportCategory.PUBLIC_INFRASTRUCTURE.value],
        "wards": ["Ward 1", "Ward 3", "Ward 5", "Ward 7"],
        "capacity": 10,
        "members": [],
    },
]

# (category, status, priority, days_created, description-ish) entries
REPORTS: list[dict] = [
    # Flagship unresolved critical incident (#72).
    {
        "category": ReportCategory.WASTE.value,
        "status": ReportStatus.REPORTED.value,
        "description": "Large illegal waste pile blocking drainage near a school.",
        "details": {
            "waste_type": "Construction debris",
            "size": "Large",
            "blocking_road": "No",
            "blocking_sidewalk": "Yes",
            "blocking_drainage": "Yes",
            "near_school": "Yes",
            "near_hospital": "No",
            "near_water": "No",
            "duration": "More than 7 days",
        },
        "created_at": hours_ago(3),
        "photo": "before",
    },
    {
        "category": ReportCategory.WATER_DRAINAGE.value,
        "status": ReportStatus.VERIFIED.value,
        "description": "Blocked drainage causing contaminated water to pool near homes.",
        "details": {
            "issue_type": "Blocked drainage",
            "drainage_blocked": "Yes",
            "sewage_visible": "No",
            "road_affected": "Yes",
            "duration": "4-7 days",
        },
        "created_at": days_ago(12),
        "resolved_after_h": 10,
        "verified": True,
        "verified_after_h": 14,
        "resolution_note": "Drainage cleared and flow restored; road washed down.",
        "photo": "both",
        "team": "Water & Drainage Team",
    },
    {
        "category": ReportCategory.AIR_POLLUTION.value,
        "status": ReportStatus.IN_PROGRESS.value,
        "description": "Open burning of plastic waste in an empty plot; smoke affecting the street.",
        "details": {
            "pollution_type": "Open burning",
            "open_burning": "Yes",
            "smoke_visible": "Yes",
            "strong_odor": "Yes",
            "near_school_hospital": "No",
            "ongoing": "Yes",
        },
        "created_at": hours_ago(9),
        "photo": "before",
        "team": "Emergency Response Team",
    },
    {
        "category": ReportCategory.WASTE.value,
        "status": ReportStatus.RESOLVED.value,
        "description": "Overflowing waste collection point attracting animals.",
        "details": {
            "waste_type": "Household waste",
            "size": "Medium",
            "blocking_sidewalk": "Yes",
            "near_school": "Yes",
            "duration": "1-3 days",
        },
        "created_at": days_ago(6),
        "resolved_after_h": 22,
        "verified_after_h": None,
        "resolution_note": "Collection point cleared; pickup schedule adjusted.",
        "photo": "after",
        "team": "Waste Collection Team",
    },
    {
        "category": ReportCategory.GREEN_SPACE.value,
        "status": ReportStatus.VERIFIED.value,
        "description": "Illegal dumping inside a neighborhood park green area.",
        "details": {
            "damage_type": "Illegal dumping",
            "tree_damage": "No",
            "illegal_dumping": "Yes",
            "sensitive_area": "Yes",
            "affected_area": "Small",
        },
        "created_at": days_ago(9),
        "resolved_after_h": 30,
        "verified": True,
        "verified_after_h": 36,
        "resolution_note": "Dumping cleared and green area replanted.",
        "photo": "after",
        "team": "Green Space Team",
    },
    {
        "category": ReportCategory.ENVIRONMENTAL_HAZARD.value,
        "status": ReportStatus.VERIFIED.value,
        "description": "Unknown chemical drums leaking near a storm drain outlet.",
        "details": {
            "hazard_type": "Chemical spill",
            "immediate_danger": "Yes",
            "public_access_affected": "Yes",
            "nearby_sensitive": "Yes",
            "hazard_severity": "High",
        },
        "created_at": days_ago(15),
        "resolved_after_h": 5,
        "verified": True,
        "verified_after_h": 28,
        "resolution_note": "Hazardous material removed by certified crew; area declared safe.",
        "team": "Emergency Response Team",
        "photo": "before",
    },
    {
        "category": ReportCategory.ROAD_OBSTRUCTION.value,
        "status": ReportStatus.ACCEPTED.value,
        "description": "Fallen tree branch blocking half the roadway after rain.",
        "details": {
            "obstruction_type": "Fallen tree / branch",
            "blocks_road": "Yes",
            "immediate_danger": "No",
            "duration": "Less than a day",
        },
        "created_at": hours_ago(30),
        "photo": "before",
        "team": "Road Response Team",
    },
    {
        "category": ReportCategory.WASTE.value,
        "status": ReportStatus.VERIFIED.value,
        "description": "Construction debris illegally dumped along the river embankment.",
        "details": {
            "waste_type": "Construction debris",
            "size": "Very large",
            "blocking_drainage": "Yes",
            "near_water": "Yes",
            "duration": "More than 7 days",
        },
        "created_at": days_ago(20),
        "resolved_after_h": 40,
        "verified": True,
        "verified_after_h": 46,
        "resolution_note": "Debris removed and embankment access restored.",
        "team": "Environmental Team 04",
        "photo": "both",
    },
    {
        "category": ReportCategory.WATER_DRAINAGE.value,
        "status": ReportStatus.VERIFIED.value,
        "description": "Sewage leakage from a broken connection near the market.",
        "details": {
            "issue_type": "Sewage leakage",
            "sewage_visible": "Yes",
            "water_overflowing": "No",
            "road_affected": "Yes",
            "duration": "1-3 days",
        },
        "created_at": days_ago(8),
        "resolved_after_h": 18,
        "verified": True,
        "verified_after_h": 24,
        "resolution_note": "Broken sewage connection repaired and area disinfected.",
        "team": "Water & Drainage Team",
    },
    {
        "category": ReportCategory.AIR_POLLUTION.value,
        "status": ReportStatus.VERIFIED.value,
        "description": "Regular smoke from a kiln disturbing residents' respiratory health.",
        "details": {
            "pollution_type": "Smoke",
            "open_burning": "No",
            "smoke_visible": "Yes",
            "ongoing": "Yes",
            "near_school_hospital": "Yes",
        },
        "created_at": days_ago(18),
        "resolved_after_h": 60,
        "verified": True,
        "verified_after_h": 72,
        "resolution_note": "Kiln fitted with emission control; monitoring scheduled.",
        "team": "Emergency Response Team",
    },
    {
        "category": ReportCategory.GREEN_SPACE.value,
        "status": ReportStatus.CANCELLED.value,
        "description": "Damaged park benches (duplicate report).",
        "details": {"damage_type": "Park / playground damage", "park_damage": "Yes",
                    "affected_area": "Small"},
        "created_at": days_ago(4),
        "team": "Green Space Team",
    },
    {
        "category": ReportCategory.ENVIRONMENTAL_HAZARD.value,
        "status": ReportStatus.REJECTED.value,
        "description": "Report outside municipal jurisdiction (river bend downstream).",
        "details": {"hazard_type": "Pollution incident", "immediate_danger": "No"},
        "created_at": days_ago(2),
    },
    {
        "category": ReportCategory.WASTE.value,
        "status": ReportStatus.REPORTED.value,
        "description": "Household waste dumped near the bus stand.",
        "details": {
            "waste_type": "Household waste", "size": "Medium",
            "blocking_sidewalk": "Yes", "duration": "Less than a day",
        },
        "created_at": hours_ago(5),
        "photo": "before",
    },
    {
        "category": ReportCategory.WATER_DRAINAGE.value,
        "status": ReportStatus.REPORTED.value,
        "description": "Drainage overflow onto the main road after heavy rain.",
        "details": {
            "issue_type": "Drainage overflow", "road_affected": "Yes",
            "water_overflowing": "Yes", "duration": "Less than a day",
        },
        "created_at": hours_ago(2),
    },
    {
        "category": ReportCategory.PUBLIC_INFRASTRUCTURE.value,
        "status": ReportStatus.VERIFIED.value,
        "description": "Streetlight cluster out along the school route.",
        "details": {
            "infrastructure_type": "Streetlight", "safety_risk": "Yes",
            "duration": "4-7 days",
        },
        "created_at": days_ago(10),
        "resolved_after_h": 50,
        "verified": True,
        "verified_after_h": 90,
        "resolution_note": "Lighting circuit repaired; all fixtures replaced.",
        "team": "Road Response Team",
    },
    {
        "category": ReportCategory.AIR_POLLUTION.value,
        "status": ReportStatus.ASSIGNED.value,
        "description": "Strong chemical odor from an abandoned industrial plot.",
        "details": {
            "pollution_type": "Strong odor", "strong_odor": "Yes",
            "ongoing": "Yes", "near_school_hospital": "No",
        },
        "created_at": hours_ago(20),
        "photo": "before",
        "team": "Emergency Response Team",
    },
    {
        "category": ReportCategory.GREEN_SPACE.value,
        "status": ReportStatus.IN_PROGRESS.value,
        "description": "Garbage accumulation degrading a riverside green corridor.",
        "details": {
            "damage_type": "Illegal dumping", "illegal_dumping": "Yes",
            "sensitive_area": "Yes", "affected_area": "Medium",
        },
        "created_at": days_ago(3),
        "photo": "before",
        "team": "Green Space Team",
    },
    {
        "category": ReportCategory.WASTE.value,
        "status": ReportStatus.VERIFIED.value,
        "description": "Scattered household waste along the sidewalk near the hospital.",
        "details": {
            "waste_type": "Household waste", "size": "Small",
            "blocking_sidewalk": "Yes", "near_hospital": "Yes",
            "duration": "1-3 days",
        },
        "created_at": days_ago(7),
        "resolved_after_h": 16,
        "verified": True,
        "verified_after_h": 20,
        "resolution_note": "Sidewalk cleared and bins installed.",
        "team": "Waste Collection Team",
        "photo": "after",
    },
]


async def seed(reset: bool = False) -> None:
    engine = create_async_engine(settings.DATABASE_URL, echo=False)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async with factory() as db:
        if reset:
            await db.execute(text("TRUNCATE TABLE notifications, air_quality_snapshots, "
                                  "report_verifications, report_status_history, report_photos, "
                                  "environmental_alerts, reports, team_members, teams, users, "
                                  "municipalities RESTART IDENTITY CASCADE"))
            await db.commit()
            print("Wiped existing data.")

        existing_mun = (await db.execute(select(Municipality).limit(1))).scalar_one_or_none()
        if existing_mun:
            municipality = existing_mun
        else:
            municipality = Municipality(name="Kathmandu", code="KMC",
                                        country="Nepal", ward_count=8)
            db.add(municipality)
            await db.flush()

        # ---- Users ----
        citizen = await _user(db, "citizen@civicos.dev", "Citizen",
                              UserRole.CITIZEN.value, municipality, ward="Ward 2")
        admin = await _user(db, "admin@civicos.dev", "Municipal Admin",
                            UserRole.ADMIN.value, municipality, ward="Ward 1", is_seed=True)
        await _user(db, "team@civicos.dev", "Team Member", UserRole.TEAM_MEMBER.value,
                    municipality, ward="Ward 1", is_seed=True)
        await _user(db, "waste@civicos.dev", "Waste Crew Lead", UserRole.TEAM_MEMBER.value,
                    municipality, ward="Ward 3", is_seed=True)
        await _user(db, "water@civicos.dev", "Drainage Officer", UserRole.TEAM_MEMBER.value,
                    municipality, ward="Ward 5", is_seed=True)
        await _user(db, "greenspace@civicos.dev", "Parks Officer", UserRole.TEAM_MEMBER.value,
                    municipality, ward="Ward 4", is_seed=True)
        await _user(db, "emergency@civicos.dev", "Response Officer", UserRole.TEAM_MEMBER.value,
                    municipality, ward="Ward 6", is_seed=True)

        # ---- Teams ----
        team_map: dict[str, Team] = {}
        for spec in TEAMS:
            team = (await db.execute(select(Team).where(Team.name == spec["name"]))).scalar_one_or_none()
            if team is None:
                team = Team(
                    name=spec["name"],
                    department=spec["department"],
                    municipality_id=municipality.id,
                    supported_categories=spec["categories"],
                    wards=spec["wards"],
                    capacity=spec["capacity"],
                    status=TeamStatus.ACTIVE.value,
                    is_seed=True,
                )
                db.add(team)
                await db.flush()
            team_map[spec["name"]] = team
            for email, label, team_name in spec["members"]:
                member = (await db.execute(
                    select(User).where(User.email == email)
                )).scalar_one()
                exists = (await db.execute(
                    select(TeamMember.id).where(
                        TeamMember.team_id == team.id, TeamMember.user_id == member.id)
                )).scalar_one_or_none()
                if exists is None:
                    db.add(TeamMember(user_id=member.id, team_id=team.id,
                                      is_lead=True if label != "Team Member" else False))

        # ---- Reports ----
        report_count = (await db.execute(select(Report.id).limit(1))).scalar_one_or_none()
        if report_count is None:
            index = 0
            for spec in REPORTS:
                index += 1
                lat, lng = ward_shift(index)
                priority = calculate_priority(spec["category"], spec["details"],
                                              has_photo=(spec.get("photo") in ("before", "both")))
                assigned_days = spec["created_at"]
                assigned_team = None
                if spec.get("team"):
                    assigned_team = team_map[spec["team"]]

                report = Report(
                    municipality_id=municipality.id,
                    category=spec["category"],
                    subcategory=_subcategory(spec),
                    description=spec["description"],
                    details=spec["details"],
                    latitude=lat,
                    longitude=lng,
                    address=f"{spec['category'].replace('_', ' ').title()} site, Kathmandu",
                    ward=f"Ward {1 + (index % 8)}",
                    status=spec["status"],
                    priority_score=min(priority.score, 100),
                    priority_level=priority.level,
                    priority_reasons=[r.as_dict() for r in priority.reasons],
                    reported_by=citizen.id,
                    assigned_team_id=assigned_team.id if assigned_team else None,
                    sla_due_at=compute_sla_due_at(spec["created_at"], priority.level),
                    is_seed=True,
                    created_at=spec["created_at"],
                    updated_at=spec["created_at"],
                )
                if spec.get("resolved_after_h"):
                    report.resolved_at = spec["created_at"] + timedelta(hours=spec["resolved_after_h"])
                    report.updated_at = report.resolved_at
                    report.response_started_at = spec["created_at"] + timedelta(hours=1)
                    report.resolution_note = spec["resolution_note"]
                    if assigned_team:
                        first_member = (await db.execute(
                            select(User.id).join(TeamMember, TeamMember.user_id == User.id)
                            .where(TeamMember.team_id == assigned_team.id).limit(1)
                        )).scalar_one_or_none()
                        report.resolved_by = first_member or admin.id
                    else:
                        report.resolved_by = admin.id
                if spec.get("verified"):
                    report.verified_at = report.resolved_at + timedelta(hours=spec["verified_after_h"])
                    report.updated_at = report.verified_at
                db.add(report)
                await db.flush()

                # photos
                if spec.get("photo") in ("before", "both"):
                    await _add_photo(db, report.id, citizen.id, "BEFORE", spec["category"], index)
                if spec.get("photo") in ("after", "both") and report.resolution_note:
                    await _add_photo(db, report.id, report.resolved_by, "AFTER", spec["category"], index + 40)

                # status history
                await _history(db, report.id, None, ReportStatus.REPORTED.value, citizen.id,
                               "Report submitted by citizen.", spec["created_at"])
                if assigned_team:
                    now_ts = spec["created_at"] + timedelta(minutes=30)
                    await _history(db, report.id, ReportStatus.REPORTED.value,
                                   ReportStatus.ASSIGNED.value, admin.id,
                                   f"Assigned to {assigned_team.name}.", now_ts)
                if report.response_started_at:
                    await _history(db, report.id, ReportStatus.ASSIGNED.value,
                                   ReportStatus.ACCEPTED.value,
                                   report.resolved_by,
                                   "Team accepted task.",
                                   report.response_started_at)
                    await _history(db, report.id, ReportStatus.ACCEPTED.value,
                                   ReportStatus.IN_PROGRESS.value,
                                   report.resolved_by,
                                   "Work started.",
                                   report.response_started_at + timedelta(minutes=12))
                if report.resolved_at:
                    await _history(db, report.id, ReportStatus.IN_PROGRESS.value,
                                   ReportStatus.RESOLVED.value, report.resolved_by,
                                   report.resolution_note, report.resolved_at)
                if report.verified_at:
                    await _history(db, report.id, ReportStatus.RESOLVED.value,
                                   ReportStatus.VERIFIED.value, citizen.id,
                                   "Citizen confirmed the problem was resolved.", report.verified_at)
                    db.add(ReportVerification(
                        report_id=report.id, citizen_id=citizen.id,
                        status=VerificationStatus.VERIFIED.value,
                        verified_at=report.verified_at,
                    ))

            print(f"Seeded {len(REPORTS)} reports.")

        # ---- Alerts ----
        if (await db.execute(select(EnvironmentalAlert.id).limit(1))).scalar_one_or_none() is None:
            db.add(EnvironmentalAlert(
                municipality_id=municipality.id,
                title="Air quality advisory",
                message="In parts of Kathmandu, air quality is Moderate. Avoid prolonged "
                        "outdoor exertion and keep windows closed during peak traffic hours.",
                severity="MEDIUM",
                category=AlertCategory.AIR_QUALITY.value,
                ward="Ward 2",
                start_at=NOW - timedelta(hours=1),
                expires_at=NOW + timedelta(hours=18),
                created_by=admin.id,
                is_active=True,
                is_seed=True,
            ))
            db.add(EnvironmentalAlert(
                municipality_id=municipality.id,
                title="Open burning is prohibited",
                message="Open burning of waste is illegal in Kathmandu. Report any open "
                        "burning to CivicOS immediately.",
                severity="HIGH",
                category=AlertCategory.GENERAL.value,
                ward="Ward 4",
                start_at=NOW - timedelta(days=1),
                expires_at=NOW + timedelta(days=6),
                created_by=admin.id,
                is_active=True,
                is_seed=True,
            ))
            print("Seeded 2 environmental alerts.")

        # ---- AQI snapshot ----
        if (await db.execute(select(AirQualitySnapshot.id).limit(1))).scalar_one_or_none() is None:
            db.add(AirQualitySnapshot(
                latitude=BASE_LAT, longitude=BASE_LNG,
                location_label="Kathmandu",
                aqi=84,
                category="Moderate",
                pollutants={"PM2.5": 22, "PM10": 46, "O3": 38, "NO2": 19},
                station="Kathmandu (regional estimate)",
                source="regional estimate",
                is_demo=True,
                sampled_at=NOW,
            ))
            print("Seeded AQI snapshot.")

        # ---- Sample notifications ----
        if (await db.execute(select(Notification.id).limit(1))).scalar_one_or_none() is None:
            db.add(Notification(
                user_id=citizen.id,
                type="ASSIGNMENT",
                title="Your report was assigned",
                body="Your report was assigned to Water & Drainage Team.",
                link="/citizen/reports",
                report_id=None,
                is_read=False,
                created_at=NOW - timedelta(days=11),
            ))
            db.add(Notification(
                user_id=citizen.id,
                type="RESOLUTION",
                title="Your report has been resolved - please verify",
                body="The drainage report you submitted has been marked resolved.",
                link="/citizen/reports",
                report_id=None,
                is_read=False,
                created_at=NOW - timedelta(days=9),
            ))
            print("Seeded sample notifications.")

        await db.commit()
        print("Seed complete.")
        print(f"Password for all accounts: {DEMO_PASSWORD}")


def _subcategory(spec: dict) -> str:
    cat = spec["category"]
    first = ["waste_type", "issue_type", "pollution_type", "damage_type", "hazard_type",
             "obstruction_type", "infrastructure_type"]
    details = spec["details"]
    for key in first:
        if details.get(key):
            return details[key]
    return "General"


async def _user(db, email: str, name: str, role: str, municipality: Municipality,
                ward: str, is_seed: bool = False) -> User:
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user is None:
        user = User(
            email=email,
            password_hash=hash_password(DEMO_PASSWORD),
            full_name=name,
            role=role,
            municipality_id=municipality.id,
            ward=ward,
            is_active=True,
            is_seed=True,
        )
        db.add(user)
        await db.flush()
    return user


async def _add_photo(db, report_id: int, uploaded_by: int, kind: str, category: str, salt: int) -> None:
    colors = {
        ReportCategory.WASTE.value: (120, 90, 40),
        ReportCategory.WATER_DRAINAGE.value: (45, 90, 120),
        ReportCategory.AIR_POLLUTION.value: (110, 110, 120),
        ReportCategory.GREEN_SPACE.value: (60, 110, 70),
        ReportCategory.ENVIRONMENTAL_HAZARD.value: (140, 60, 40),
        ReportCategory.ROAD_OBSTRUCTION.value: (90, 90, 100),
        ReportCategory.OTHER.value: (100, 100, 100),
    }
    rgb = colors.get(category, (100, 100, 100))
    if kind == "AFTER":
        rgb = (70, 120, 80)
    data = make_png(rgb)
    filename = f"seed_{report_id}_{kind.lower()}_{salt}.png"
    (settings.uploads_abs_dir / filename).write_bytes(data)
    db.add(ReportPhoto(
        report_id=report_id, kind=kind, filename=filename,
        content_type="image/png", size_bytes=len(data), uploaded_by=uploaded_by,
    ))


async def _history(db, report_id: int, old: str | None, new: str, changed_by: int | None,
                   note: str, when: datetime) -> None:
    db.add(ReportStatusHistory(
        report_id=report_id, old_status=old, new_status=new,
        changed_by=changed_by or 1, note=note, created_at=when,
    ))


async def main() -> None:
    reset = "--reset" in sys.argv
    await seed(reset=reset)


if __name__ == "__main__":
    asyncio.run(main())