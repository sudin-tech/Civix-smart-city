from __future__ import annotations

import math
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, require_roles
from app.core.config import settings
from app.core.enums import (
    NotificationType,
    PhotoKind,
    ReportStatus,
    UserRole,
)
from app.db.models.report import Report, ReportPhoto, ReportStatusHistory
from app.db.models.team import Team, TeamMember
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.report import (
    AssignRequest,
    InternalNoteRequest,
    ReportCreate,
    StatusChangeRequest,
    VerifyRequest,
)
from app.services import dedup, emails, notifications
from app.services.categories import CATEGORY_MAP, CATEGORIES, subcategory_from_answers
from app.services.geolocation import haversine_km, nearest_ward
from app.services.priority import calculate_priority
from app.repositories.reports import get_report as load_report
from app.services.serializers import (
    get_recommendation,
    report_detail,
    report_summary,
    report_load_options,
    team_ids_for_user,
)
from app.services.sla import compute_sla_due_at
from app.services.status import StatusWorkflowError, change_status, create_verification

router = APIRouter(prefix="/reports", tags=["reports"])

TERMINAL = {ReportStatus.VERIFIED.value, ReportStatus.CANCELLED.value, ReportStatus.REJECTED.value}


# --------------------------------------------------------------------------- #
# Categories / form schema
# --------------------------------------------------------------------------- #
@router.get("/categories", summary="Report categories and dynamic questions")
async def categories_schema() -> list[dict]:
    return [
        {
            "code": c.code,
            "name": c.name,
            "short_name": c.short_name,
            "description": c.description,
            "environmental": c.environmental,
            "questions": [
                {
                    "key": q.key,
                    "label": q.label,
                    "type": q.type,
                    "options": q.options,
                    "required": q.required,
                }
                for q in c.questions
            ],
        }
        for c in CATEGORIES
    ]


# --------------------------------------------------------------------------- #
# Create
# --------------------------------------------------------------------------- #
@router.post("", summary="Create a new environmental report", status_code=201)
async def create_report(
    payload: ReportCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    if payload.category not in CATEGORY_MAP:
        raise HTTPException(status_code=422, detail=f"Unknown category: {payload.category}.")

    details = payload.details or {}
    category_def = CATEGORY_MAP[payload.category]

    # Validate structured answers against the category schema.
    for q in category_def.questions:
        if q.required and (details.get(q.key) in (None, "")):
            raise HTTPException(status_code=422, detail=f"Question is required: {q.label}")
        answer = details.get(q.key)
        if q.type in ("select", "radio") and answer not in (None, "") and q.options:
            if answer not in q.options:
                raise HTTPException(
                    status_code=422, detail=f"Invalid answer for '{q.label}': {answer}"
                )
        if q.type == "yes_no" and answer not in (None, "Yes", "No"):
            raise HTTPException(status_code=422, detail=f"Invalid answer for '{q.label}': {answer}")

    ward = payload.ward
    if not ward and payload.latitude is not None and payload.longitude is not None:
        ward = nearest_ward(payload.latitude, payload.longitude)
    ward = ward or user.ward or "Ward 1"
    created_at = datetime.now(timezone.utc)
    priority = calculate_priority(payload.category, details, has_photo=False)

    report = Report(
        municipality_id=user.municipality_id,
        category=payload.category,
        subcategory=subcategory_from_answers(payload.category, details),
        description=payload.description.strip(),
        details=details,
        latitude=payload.latitude,
        longitude=payload.longitude,
        address=payload.address,
        ward=ward,
        severity=payload.severity,
        status=ReportStatus.REPORTED.value,
        priority_score=min(priority.score, 100),
        priority_level=priority.level,
        priority_reasons=[r.as_dict() for r in priority.reasons],
        reported_by=user.id,
        sla_due_at=compute_sla_due_at(created_at, priority.level),
        created_at=created_at,
        updated_at=created_at,
    )
    db.add(report)
    await db.flush()

    # Link this report to an existing open lead for the same incident, if any.
    # Duplicates keep their own rows so every reporter's thread stays intact.
    lead = await dedup.find_duplicate_lead(
        db,
        category=payload.category,
        latitude=payload.latitude,
        longitude=payload.longitude,
        created_at=created_at,
        exclude_id=report.id,
    )
    if lead is not None:
        report.duplicate_of_id = lead.id

    db.add(
        ReportStatusHistory(
            report_id=report.id,
            old_status=None,
            new_status=ReportStatus.REPORTED.value,
            changed_by=user.id,
            note="Report submitted by citizen.",
            created_at=created_at,
        )
    )
    await db.commit()
    return await report_detail(db, await load_report(db, report.id), viewer_role=user.role)


# --------------------------------------------------------------------------- #
# List
# --------------------------------------------------------------------------- #
@router.get("", summary="List reports with filtering and pagination")
async def list_reports(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str | None = None,
    category: str | None = None,
    priority: str | None = None,
    status: str | None = None,
    ward: str | None = None,
    team_id: int | None = None,
    mine: bool = False,
    scope: str | None = Query(None, description="mine | nearby | all"),
    latitude: float | None = None,
    longitude: float | None = None,
    radius_km: float | None = Query(None, ge=0.1, le=100),
    sort: str = "priority",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    filters = []
    if user.municipality_id:
        filters.append(Report.municipality_id == user.municipality_id)

    if user.role == UserRole.ADMIN.value:
        # The moderation queue shows each duplicate group as one incident (the lead).
        filters.append(Report.duplicate_of_id.is_(None))
    elif user.role == UserRole.CITIZEN.value:
        if scope == "all" or mine is True:
            filters.append(Report.reported_by == user.id)
        elif scope == "nearby":
            pass  # public nearby view
        else:
            filters.append(Report.reported_by == user.id)
    elif user.role == UserRole.TEAM_MEMBER.value:
        team_ids = await team_ids_for_user(db, user.id)
        if not team_ids:
            return {"items": [], "meta": {"page": page, "limit": limit, "total": 0, "pages": 0}}
        filters.append(Report.assigned_team_id.in_(team_ids))

    if search:
        filters.append(
            or_(
                Report.description.ilike(f"%{search}%"),
                Report.address.ilike(f"%{search}%"),
                Report.subcategory.ilike(f"%{search}%"),
            )
        )
    if category:
        filters.append(Report.category == category)
    if priority:
        filters.append(Report.priority_level == priority)
    if status:
        if status == "OPEN":
            filters.append(Report.status.notin_(list(TERMINAL)))
        else:
            filters.append(Report.status == status)
    if ward:
        filters.append(Report.ward == ward)
    if team_id:
        filters.append(Report.assigned_team_id == team_id)

    total_stmt = select(func.count(Report.id)).where(*filters)
    total = int((await db.execute(total_stmt)).scalar() or 0)

    order = {
        "created": desc(Report.created_at),
        "updated": desc(Report.updated_at),
    }.get(sort)
    stmt = select(Report).options(*report_load_options()).where(*filters)
    if sort == "priority":
        stmt = stmt.order_by(
            desc(Report.priority_score),
            (Report.sla_due_at.is_(None)),
            Report.sla_due_at,
            desc(Report.created_at),
        )
    else:
        stmt = stmt.order_by(order if order is not None else desc(Report.created_at))

    stmt = stmt.offset((page - 1) * limit).limit(limit)
    rows = (await db.execute(stmt)).scalars().all()

    items = []
    lead_ids = {row.duplicate_of_id or row.id for row in rows}
    dup_counts: dict[int, int] = {}
    if lead_ids:
        counts = (await db.execute(
            select(Report.duplicate_of_id, func.count(Report.id))
            .where(Report.duplicate_of_id.in_(list(lead_ids)))
            .group_by(Report.duplicate_of_id)
        )).all()
        dup_counts = {int(lead_id): int(n) for lead_id, n in counts}
    for report in rows:
        summary = report_summary(report)
        if scope == "nearby" and latitude is not None and longitude is not None and \
                report.latitude is not None and report.longitude is not None:
            dist = haversine_km(latitude, longitude, report.latitude, report.longitude)
            if radius_km and dist > radius_km:
                continue
            summary["distance_km"] = round(dist, 2)
        summary["duplicates_count"] = dup_counts.get(report.duplicate_of_id or report.id, 0)
        summary["is_seed"] = report.is_seed
        items.append(summary)

    pages = math.ceil(total / limit)
    return {"items": items, "meta": {"page": page, "limit": limit, "total": total, "pages": pages}}


# --------------------------------------------------------------------------- #
# Detail
# --------------------------------------------------------------------------- #
@router.get("/{report_id}", summary="Report detail (role-aware)")
async def get_report(
    report_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    report = await load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    await _check_access(db, report, user)
    detail = await report_detail(db, report, viewer_role=user.role)
    if user.role in (UserRole.ADMIN.value, UserRole.TEAM_MEMBER.value):
        rec = await get_recommendation(db, report)
        detail["recommendation"] = rec
    return detail


# --------------------------------------------------------------------------- #
# Recommendation
# --------------------------------------------------------------------------- #
@router.get("/{report_id}/recommendation", summary="Recommended team for a report")
async def recommendation(
    report_id: int,
    user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEAM_MEMBER)),
    db: AsyncSession = Depends(get_db),
) -> dict:
    report = await load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    rec = await get_recommendation(db, report)
    return {"recommendation": rec}


# --------------------------------------------------------------------------- #
# Photo upload
# --------------------------------------------------------------------------- #
@router.post("/{report_id}/photos", summary="Upload evidence photo", status_code=201)
async def upload_photo(
    report_id: int,
    file: UploadFile = File(...),
    kind: str = Form(PhotoKind.BEFORE.value),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    report = await load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    if user.role != UserRole.ADMIN.value and report.reported_by != user.id:
        team_ids = await team_ids_for_user(db, user.id)
        if report.assigned_team_id not in team_ids:
            raise HTTPException(status_code=403, detail="You cannot add photos to this report.")

    content_type = (file.content_type or "").lower()
    if content_type not in settings.allowed_image_types:
        raise HTTPException(status_code=415, detail="Only JPEG, PNG or WebP images are supported.")

    raw = await file.read()
    if len(raw) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"Image is larger than {settings.MAX_UPLOAD_MB} MB.")

    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}.get(content_type, "img")
    filename = f"{uuid.uuid4().hex}.{ext}"
    settings.uploads_abs_dir.mkdir(parents=True, exist_ok=True)
    (settings.uploads_abs_dir / filename).write_bytes(raw)

    photo = ReportPhoto(
        report_id=report.id,
        kind=kind.upper() if kind.upper() in {k.value for k in PhotoKind} else PhotoKind.BEFORE.value,
        filename=filename,
        content_type=content_type,
        size_bytes=len(raw),
        uploaded_by=user.id,
    )
    db.add(photo)
    await db.flush()

    priority = calculate_priority(report.category, report.details or {}, has_photo=True)
    priority_changed = priority.level != report.priority_level or priority.score != report.priority_score
    report.priority_score = min(priority.score, 100)
    report.priority_level = priority.level
    report.priority_reasons = [r.as_dict() for r in priority.reasons]
    if priority_changed:
        db.add(
            ReportStatusHistory(
                report_id=report.id,
                old_status=report.status,
                new_status=report.status,
                changed_by=user.id,
                note=f"Priority recalculated with photo evidence → {priority.level} ({priority.score})",
                created_at=datetime.now(timezone.utc),
            )
        )
    await db.commit()

    updated = await load_report(db, report.id)
    return await report_detail(db, updated, viewer_role=user.role)


# --------------------------------------------------------------------------- #
# Assign
# --------------------------------------------------------------------------- #
@router.post("/{report_id}/assign", summary="Assign a team (admin)")
async def assign_team(
    report_id: int,
    payload: AssignRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> dict:
    report = await load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    team = await db.get(Team, payload.team_id)
    if team is None:
        raise HTTPException(status_code=404, detail="Team not found.")

    report.assigned_team_id = team.id
    if report.status not in (ReportStatus.ASSIGNED.value,):
        await change_status(db, report, ReportStatus.ASSIGNED.value, user=admin,
                            note=payload.note or f"Assigned to {team.name}.")
    else:
        report.updated_at = datetime.now(timezone.utc)
        db.add(
            ReportStatusHistory(
                report_id=report.id,
                old_status=ReportStatus.ASSIGNED.value,
                new_status=ReportStatus.ASSIGNED.value,
                changed_by=admin.id,
                note=f"Reassigned to {team.name}.",
                created_at=datetime.now(timezone.utc),
            )
        )

    # Notify team members + reporter
    members = (await db.execute(
        select(TeamMember.user_id).where(TeamMember.team_id == team.id)
    )).scalars().all()
    for member_id in members:
        await notifications.notify(
            db, user_id=member_id, type=NotificationType.ASSIGNMENT.value,
            title="New incident assigned",
            body=f"You have been assigned report #{report.id} ({report.category}).",
            link=f"/team/tasks/{report.id}", report_id=report.id,
        )
    await notifications.notify(
        db, user_id=report.reported_by, type=NotificationType.ASSIGNMENT.value,
        title="Team assigned to your report",
        body=(
            f"Your report #{report.id} was reviewed, and {team.name} "
            "has been assigned to fix the issue."
        ),
        link=f"/citizen/reports/{report.id}", report_id=report.id,
    )

    reporter = await db.get(User, report.reported_by)
    if reporter is not None:
        await emails.send_email(
            reporter.email,
            f"Team assigned to your report #{report.id}",
            (
                f"Your report #{report.id} was reviewed, and {team.name} has been "
                "assigned to fix the issue.\n\n"
                f"Track its progress: {settings.FRONTEND_ORIGIN}/citizen/reports/{report.id}"
            ),
        )

    # Mirror the assignment across the duplicate group so the whole incident is
    # worked by one team and every reporter is kept in the loop.
    lead, siblings = await dedup.incident_group(db, report)
    group_members = ([lead] + siblings) if lead.id != report.id else siblings
    for sibling in group_members:
        if sibling.status not in (
            ReportStatus.REPORTED.value, ReportStatus.ASSIGNED.value, ReportStatus.REJECTED.value,
        ):
            continue
        if sibling.assigned_team_id == team.id and sibling.status == ReportStatus.ASSIGNED.value:
            continue
        sibling.assigned_team_id = team.id
        sibling.updated_at = datetime.now(timezone.utc)
        if sibling.status != ReportStatus.ASSIGNED.value:
            previous = sibling.status
            sibling.status = ReportStatus.ASSIGNED.value
            db.add(
                ReportStatusHistory(
                    report_id=sibling.id,
                    old_status=previous,
                    new_status=ReportStatus.ASSIGNED.value,
                    changed_by=admin.id,
                    note=f"Grouped duplicate - assigned with report #{report.id}.",
                    created_at=datetime.now(timezone.utc),
                )
            )
        await notifications.notify(
            db, user_id=sibling.reported_by, type=NotificationType.ASSIGNMENT.value,
            title="Team assigned to your report",
            body=(
                f"Your report #{sibling.id} was reviewed, and {team.name} "
                "has been assigned to fix the issue."
            ),
            link=f"/citizen/reports/{sibling.id}", report_id=sibling.id,
        )
        sibling_reporter = await db.get(User, sibling.reported_by)
        if sibling_reporter is not None:
            await emails.send_email(
                sibling_reporter.email,
                f"Team assigned to your report #{sibling.id}",
                (
                    f"Your report #{sibling.id} was reviewed, and {team.name} has been "
                    "assigned to fix the issue.\n\n"
                    f"Track its progress: {settings.FRONTEND_ORIGIN}/citizen/reports/{sibling.id}"
                ),
            )

    await db.commit()
    updated = await load_report(db, report.id)
    return await report_detail(db, updated, viewer_role=admin.role)


# --------------------------------------------------------------------------- #
# Status change
# --------------------------------------------------------------------------- #
@router.post("/{report_id}/status", summary="Advance report status (admin or assigned team)")
async def update_status(
    report_id: int,
    payload: StatusChangeRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    report = await load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    await _check_status_permission(db, report, user, payload.new_status)

    previous_team_id = report.assigned_team_id
    try:
        report = await change_status(
            db, report, payload.new_status, user=user,
            note=payload.note, resolution_note=payload.resolution_note,
        )
    except StatusWorkflowError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    if payload.new_status == ReportStatus.REASSIGNMENT_REQUESTED.value:
        admins = (await db.execute(
            select(User.id).where(User.role == UserRole.ADMIN.value)
        )).scalars().all()
        for admin_id in admins:
            await notifications.notify(
                db, user_id=admin_id, type=NotificationType.ASSIGNMENT.value,
                title="Reassignment requested",
                body=(
                    f"Team #{previous_team_id} requested reassignment for report #{report.id}."
                    if previous_team_id
                    else f"The assigned team requested reassignment for report #{report.id}."
                ),
                link=f"/admin/reports/{report.id}", report_id=report.id,
            )

    await db.commit()
    updated = await load_report(db, report.id)
    return await report_detail(db, updated, viewer_role=user.role)


# --------------------------------------------------------------------------- #
# Verify
# --------------------------------------------------------------------------- #
@router.post("/{report_id}/verify", summary="Citizen verifies resolution")
async def verify_report(
    report_id: int,
    payload: VerifyRequest,
    citizen: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    report = await load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    if report.reported_by != citizen.id:
        raise HTTPException(status_code=403, detail="Only the reporting citizen can verify this report.")

    try:
        verification = await create_verification(
            db, report, citizen_id=citizen.id, approved=payload.approved, note=payload.note
        )
    except StatusWorkflowError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    admins = (await db.execute(select(User.id).where(User.role == UserRole.ADMIN.value))).scalars().all()
    for admin_id in admins:
        await notifications.notify(
            db, user_id=admin_id, type=NotificationType.VERIFICATION.value,
            title="Resolution verified" if payload.approved else "Resolution disputed",
            body=(
                f"Citizen confirmed report #{report.id} is resolved."
                if payload.approved
                else f"Citizen disputes resolution of report #{report.id}. Review required."
            ),
            link=f"/admin/reports/{report.id}", report_id=report.id,
        )

    await db.commit()
    updated = await load_report(db, report.id)
    return await report_detail(db, updated, viewer_role=citizen.role)


# --------------------------------------------------------------------------- #
# Internal notes
# --------------------------------------------------------------------------- #
@router.patch("/{report_id}/internal-notes", summary="Add internal admin note")
async def add_internal_note(
    report_id: int,
    payload: InternalNoteRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> dict:
    report = await load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    existing = report.internal_notes or ""
    stamp = f"[{datetime.now(timezone.utc).isoformat()}]"
    report.internal_notes = f"{existing}\n{stamp} {payload.note}".strip() if existing else f"{stamp} {payload.note}"
    await db.commit()
    return {"message": "Note added."}


# --------------------------------------------------------------------------- #
# Permission helpers
# --------------------------------------------------------------------------- #
async def _check_access(db: AsyncSession, report: Report, user: User) -> None:
    if user.role == UserRole.ADMIN.value:
        return
    if user.role == UserRole.TEAM_MEMBER.value:
        team_ids = await team_ids_for_user(db, user.id)
        if report.assigned_team_id not in team_ids and report.reported_by != user.id:
            raise HTTPException(status_code=403, detail="You cannot access this report.")
        return
    if report.reported_by != user.id:
        raise HTTPException(status_code=403, detail="You can only view your own reports.")


async def _check_status_permission(db: AsyncSession, report: Report, user: User, new_status: str) -> None:
    is_admin = user.role == UserRole.ADMIN.value
    is_citizen = user.role == UserRole.CITIZEN.value
    team_ids = await team_ids_for_user(db, user.id)
    is_assigned_team_member = report.assigned_team_id is not None and report.assigned_team_id in team_ids

    admin_statuses = {ReportStatus.ASSIGNED.value, ReportStatus.REJECTED.value, ReportStatus.CANCELLED.value}
    team_statuses = {
        ReportStatus.ACCEPTED.value, ReportStatus.REJECTED.value,
        ReportStatus.REASSIGNMENT_REQUESTED.value, ReportStatus.IN_PROGRESS.value,
        ReportStatus.RESOLVED.value,
    }

    if is_citizen:
        raise HTTPException(status_code=403, detail="Citizens cannot change report status.")

    if is_admin and new_status in admin_statuses:
        return
    if is_assigned_team_member and new_status in team_statuses:
        return
    raise HTTPException(status_code=403, detail="You do not have permission for this status change.")