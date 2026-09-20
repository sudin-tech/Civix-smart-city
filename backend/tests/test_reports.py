"""Report creation, validation, photo uploads and permissions."""

from __future__ import annotations

from io import BytesIO

from PIL import Image

from app.core.enums import UserRole
from tests.helpers import auth, make_user, register_citizen, valid_waste_details


async def _create_waste_report(client, token, **overrides):
    payload = {
        "category": "WASTE",
        "description": "Construction debris dumped by the lake edge.",
        "details": valid_waste_details(),
        "latitude": 21.1458,
        "longitude": 79.0882,
        "address": "Lake North Gate",
        "ward": "Ward 3",
        "severity": "HIGH",
        **overrides,
    }
    resp = await client.post("/api/reports", json=payload, headers=auth(token))
    return resp


async def test_create_report_scores_priority(client):
    token = await register_citizen(client, "rep1@civicos.dev")
    resp = await _create_waste_report(client, token)
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["status"] == "REPORTED"
    assert 0 <= body["priority_score"] <= 100
    assert body["priority_level"] in ("LOW", "MEDIUM", "HIGH", "CRITICAL")
    assert body["priority_reasons"]
    assert body["sla_hours"] in (4, 12, 24, 72)
    assert body["details"]["waste_type"] == "Construction debris"


async def test_create_report_requires_category_questions(client):
    token = await register_citizen(client, "rep2@civicos.dev")
    payload = {
        "category": "WASTE",
        "description": "Waste pile missing details.",
        "details": {"waste_type": ""},
    }
    resp = await client.post("/api/reports", json=payload, headers=auth(token))
    assert resp.status_code == 422


async def test_create_report_rejects_invalid_answer(client):
    token = await register_citizen(client, "rep3@civicos.dev")
    payload = {
        "category": "WASTE",
        "description": "Invalid select option test.",
        "details": {**valid_waste_details(), "waste_type": "Banana peel (not an option)"},
    }
    resp = await client.post("/api/reports", json=payload, headers=auth(token))
    assert resp.status_code == 422


async def test_create_report_rejects_unknown_category(client):
    token = await register_citizen(client, "rep4@civicos.dev")
    resp = await _create_waste_report(client, token, category="BANANA")
    assert resp.status_code == 422


async def test_citizen_sees_only_own_reports_in_default_list(client):
    token_a = await register_citizen(client, "own1@civicos.dev")
    token_b = await register_citizen(client, "own2@civicos.dev")
    await _create_waste_report(client, token_a)
    await _create_waste_report(client, token_b)

    mine = await client.get("/api/reports", headers=auth(token_a))
    assert mine.status_code == 200
    assert mine.json()["meta"]["total"] == 1
    assert mine.json()["items"][0]["reported_by"] == (await whoami(client, token_a))["id"]


async def test_list_supports_created_and_updated_sorting(client):
    token = await register_citizen(client, "sort1@civicos.dev")
    for _ in range(3):
        await _create_waste_report(client, token)

    for sort in ("created", "updated"):
        resp = await client.get(f"/api/reports?sort={sort}", headers=auth(token))
        assert resp.status_code == 200, resp.text
        ids = [r["id"] for r in resp.json()["items"]]
        assert ids == sorted(ids, reverse=True)


async def test_list_rejects_limit_above_cap(client):
    token = await register_citizen(client, "cap1@civicos.dev")
    resp = await client.get("/api/reports?limit=500", headers=auth(token))
    assert resp.status_code == 422


async def test_citizen_cannot_view_other_report_detail(client):
    token_a = await register_citizen(client, "priv1@civicos.dev")
    token_b = await register_citizen(client, "priv2@civicos.dev")
    created = await _create_waste_report(client, token_a)
    rid = created.json()["id"]
    resp = await client.get(f"/api/reports/{rid}", headers=auth(token_b))
    assert resp.status_code == 403


async def test_photo_upload_boosts_priority(client):
    token = await register_citizen(client, "photo@civicos.dev")
    created = await _create_waste_report(client, token, details={**valid_waste_details(), "size": "Medium"})
    assert created.status_code == 201, created.text
    rid = created.json()["id"]
    before_score = created.json()["priority_score"]

    img = Image.new("RGB", (64, 64), color=(73, 109, 137))
    buf = BytesIO()
    img.save(buf, format="PNG")
    files = {"file": ("photo.png", buf.getvalue(), "image/png")}
    resp = await client.post(
        f"/api/reports/{rid}/photos", files=files, data={"kind": "BEFORE"},
        headers=auth(token),
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["priority_score"] == min(100, before_score + 5)
    assert body["photos"]


async def test_photo_upload_rejects_non_image(client):
    token = await register_citizen(client, "badphoto@civicos.dev")
    created = await _create_waste_report(client, token)
    rid = created.json()["id"]
    resp = await client.post(
        f"/api/reports/{rid}/photos",
        files={"file": ("evil.txt", b"not an image", "text/plain")},
        data={"kind": "BEFORE"},
        headers=auth(token),
    )
    assert resp.status_code == 415


async def test_citizen_cannot_add_photo_to_others_report(client):
    token_a = await register_citizen(client, "ph1@civicos.dev")
    token_b = await register_citizen(client, "ph2@civicos.dev")
    created = await _create_waste_report(client, token_a)
    rid = created.json()["id"]
    img = Image.new("RGB", (32, 32))
    buf = BytesIO()
    img.save(buf, format="PNG")
    resp = await client.post(
        f"/api/reports/{rid}/photos",
        files={"file": ("p.png", buf.getvalue(), "image/png")},
        headers=auth(token_b),
    )
    assert resp.status_code == 403


async def test_list_filters_by_priority_and_status(client):
    admin = await make_user("filtermgr@civicos.dev", role=UserRole.ADMIN)
    token = await register_citizen(client, "filter@civicos.dev")
    await _create_waste_report(client, token, details={
        **valid_waste_details(),
        "size": "Very large",
        "blocking_road": "Yes",
        "blocking_drainage": "Yes",
        "duration": "More than 7 days",
    })

    critical = await client.get("/api/reports?priority=CRITICAL", headers=auth(token))
    assert critical.status_code == 200
    assert critical.json()["items"], "expected at least one CRITICAL waste report"

    resp = await client.get("/api/reports?status=REPORTED", headers=auth(token))
    assert resp.json()["meta"]["total"] >= 1

    guarded = await client.get("/api/reports?status=VERIFIED", headers=auth(token))
    assert guarded.json()["meta"]["total"] == 0


async def whoami(client, token):
    resp = await client.get("/api/auth/me", headers=auth(token))
    assert resp.status_code == 200
    return resp.json()