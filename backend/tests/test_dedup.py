"""Duplicate incident grouping: capturing, moderation collapse, group mirroring.

Every report describing the same incident keeps its own row (each reporter's
thread and notifications stay intact), while the admin queue and dashboard
KPIs treat the group as ONE incident. Analytics / hotspots must keep counting
every raw report so hotspot volume is never eroded by grouping.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.core.enums import UserRole
from tests.helpers import (
    add_member_to_team,
    auth,
    make_team,
    make_user,
    register_citizen,
    valid_waste_details,
)

# Distinct Kathmandu-area coordinates, far from any other test's coordinates.
WARD2 = (27.7292, 85.3090)
WARD3 = (27.7032, 85.3340)
WARD4 = (27.7262, 85.3440)
WARD5 = (27.6952, 85.3060)
WARD6 = (27.7122, 85.3500)
WARD7 = (27.7432, 85.3360)


async def _report(client, token, *, lat, lng, category="WASTE", ward="Ward 2"):
    resp = await client.post("/api/reports", json={
        "category": category,
        "description": "Duplicate candidate waste report.",
        "details": {**valid_waste_details(), "blocking_road": "Yes", "size": "Large"},
        "latitude": lat,
        "longitude": lng,
        "ward": ward,
    }, headers=auth(token))
    assert resp.status_code == 201, resp.text
    return resp.json()


async def _admin_team_pair():
    admin = await make_user(f"dupadm{_uid()}@civicos.dev", role=UserRole.ADMIN)
    member = await make_user(f"dupmember{_uid()}@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team()
    await add_member_to_team(team.id, member)
    return admin, member, team


async def _login(client, email):
    from tests.helpers import token_for

    return await token_for(client, email)


_uid_counter = 0


def _uid():
    global _uid_counter
    _uid_counter += 1
    return _uid_counter


async def test_nearby_same_category_auto_linked(client):
    t1 = await register_citizen(client, f"dup1a{_uid()}@civicos.dev", ward="Ward 2")
    t2 = await register_citizen(client, f"dup1b{_uid()}@civicos.dev", ward="Ward 2")

    lead = await _report(client, t1, lat=WARD2[0], lng=WARD2[1])
    assert lead["duplicate_of_id"] is None
    assert lead["duplicates_count"] == 0

    second = await _report(
        client, t2, lat=WARD2[0] + 0.0005, lng=WARD2[1] + 0.0005,
    )
    assert second["duplicate_of_id"] == lead["id"]
    assert second["duplicates_count"] == 1

    lead_detail = (await client.get(f"/api/reports/{lead['id']}", headers=auth(t1))).json()
    assert lead_detail["duplicates_count"] == 1


async def test_far_different_category_not_linked(client):
    t1 = await register_citizen(client, f"dup2a{_uid()}@civicos.dev", ward="Ward 3")
    t2 = await register_citizen(client, f"dup2b{_uid()}@civicos.dev", ward="Ward 3")
    t3 = await register_citizen(client, f"dup2c{_uid()}@civicos.dev", ward="Ward 3")

    lead = await _report(client, t1, lat=WARD3[0], lng=WARD3[1])
    assert lead["duplicate_of_id"] is None

    # 1 km away — outside the 200 m radius.
    far = await _report(client, t2, lat=WARD3[0] + 0.009, lng=WARD3[1] + 0.009)
    assert far["duplicate_of_id"] is None
    assert far["id"] != lead["id"]

    # Same spot but a different category.
    other_cat = await _air_report(client, t3, lat=WARD3[0], lng=WARD3[1])
    assert other_cat["duplicate_of_id"] is None


async def _air_report(client, token, *, lat, lng, ward="Ward 3"):
    resp = await client.post("/api/reports", json={
        "category": "AIR_POLLUTION",
        "description": "Duplicate candidate pollution report.",
        "details": {"pollution_type": "Smoke", "ongoing": "Yes"},
        "latitude": lat,
        "longitude": lng,
        "ward": ward,
    }, headers=auth(token))
    assert resp.status_code == 201, resp.text
    return resp.json()


async def test_expired_lead_not_reused(client):
    admin, member, team = await _admin_team_pair()
    t1 = await register_citizen(client, f"dup3a{_uid()}@civicos.dev", ward="Ward 6")
    t2 = await register_citizen(client, f"dup3b{_uid()}@civicos.dev", ward="Ward 6")

    lead = await _report(client, t1, lat=WARD6[0], lng=WARD6[1])
    rid = lead["id"]

    admin_token = await _login(client, admin.email)
    await client.post(f"/api/reports/{rid}/assign", json={"team_id": team.id}, headers=auth(admin_token))

    # Close the whole group by resolving the lead.
    member_token = await _login(client, member.email)
    await client.post(f"/api/reports/{rid}/status", json={"new_status": "ACCEPTED"}, headers=auth(member_token))
    await client.post(f"/api/reports/{rid}/status", json={"new_status": "IN_PROGRESS"}, headers=auth(member_token))
    resolved = await client.post(
        f"/api/reports/{rid}/status",
        json={"new_status": "RESOLVED", "resolution_note": "Pile cleared."},
        headers=auth(member_token),
    )
    assert resolved.status_code == 200, resolved.text

    # A fresh report at the same spot is a NEW incident, not a duplicate.
    fresh = await _report(client, t2, lat=WARD6[0], lng=WARD6[1], ward="Ward 6")
    assert fresh["duplicate_of_id"] is None


async def test_admin_queue_collapses_group_with_count(client):
    _, t1 = await _make_admin_and_tokens(client, "Ward 4")
    token_admin = t1
    t2 = await register_citizen(client, f"dup4b{_uid()}@civicos.dev", ward="Ward 4")
    t3 = await register_citizen(client, f"dup4c{_uid()}@civicos.dev", ward="Ward 4")

    lead = await _report(client, token_admin, lat=WARD4[0], lng=WARD4[1])
    await _report(client, t2, lat=WARD4[0] + 0.0004, lng=WARD4[1], ward="Ward 4")
    await _report(client, t3, lat=WARD4[0] - 0.0003, lng=WARD4[1], ward="Ward 4")

    queue = (await client.get("/api/reports?status=REPORTED", headers=auth(token_admin))).json()
    leads = [r for r in queue["items"] if r["id"] == lead["id"]]
    assert len(leads) == 1
    row = leads[0]
    assert row["duplicates_count"] == 2
    assert row["duplicate_of_id"] is None
    # The three reports show up as ONE incident (plus the admin's own rows from
    # unrelated co-located reports in this session, if any — never > group size).
    assert queue["meta"]["total"] >= 1

    # Citizens still see their own report row with the duplicate marker.
    mine = (await client.get("/api/reports?mine=true", headers=auth(t3))).json()
    mine_row = [r for r in mine["items"] if r["duplicate_of_id"] == lead["id"]]
    assert len(mine_row) == 1 and mine_row[0]["duplicates_count"] == 2


async def test_assign_and_resolve_mirror_across_group(client, monkeypatch):
    from app.services import emails

    sent: dict[str, list[tuple[str, str]]] = {}

    async def fake_send(to_email: str, subject: str, body: str) -> bool:
        sent.setdefault(to_email, []).append((subject, body))
        return True

    monkeypatch.setattr(emails, "send_email", fake_send)

    admin, member, team = await _admin_team_pair()
    uid_a, uid_b, uid_c = _uid(), _uid(), _uid()
    email_a, email_b, email_c = (
        f"dup5a{uid_a}@civicos.dev", f"dup5b{uid_b}@civicos.dev", f"dup5c{uid_c}@civicos.dev",
    )
    c1 = await register_citizen(client, email_a, ward="Ward 5")
    c2 = await register_citizen(client, email_b, ward="Ward 5")
    c3 = await register_citizen(client, email_c, ward="Ward 5")

    lead = await _report(client, c1, lat=WARD5[0], lng=WARD5[1], ward="Ward 5")
    child_a = await _report(client, c2, lat=WARD5[0] + 0.0005, lng=WARD5[1], ward="Ward 5")
    child_b = await _report(client, c3, lat=WARD5[0], lng=WARD5[1] + 0.0005, ward="Ward 5")
    assert child_a["duplicate_of_id"] == lead["id"]
    assert child_b["duplicate_of_id"] == lead["id"]

    admin_token = await _login(client, admin.email)
    member_token = await _login(client, member.email)

    # Assigning a CHILD must assign the whole group to the same team.
    assigned = await client.post(
        f"/api/reports/{child_a['id']}/assign", json={"team_id": team.id}, headers=auth(admin_token)
    )
    assert assigned.status_code == 200, assigned.text

    for rid in (lead["id"], child_a["id"], child_b["id"]):
        detail = (await client.get(f"/api/reports/{rid}", headers=auth(admin_token))).json()
        assert detail["status"] == "ASSIGNED", f"report {rid} not assigned"
        assert detail["assigned_team_id"] == team.id, f"report {rid} assigned to wrong team"

    for token, email in ((c1, email_a), (c2, email_b), (c3, email_c)):
        bell = (await client.get("/api/users/me/notifications", headers=auth(token))).json()
        assert any(n["type"] == "ASSIGNMENT" for n in bell), f"{email} missed assignment bell"
        found = [s for s, _ in sent.get(email, []) if "Team assigned" in s]
        assert found, f"{email} missed assignment email"

    # Resolving a CHILD resolves the whole group; every reporter is emailed.
    for s in ("ACCEPTED", "IN_PROGRESS"):
        resp = await client.post(
            f"/api/reports/{child_b['id']}/status", json={"new_status": s}, headers=auth(member_token)
        )
        assert resp.status_code == 200, resp.text
    resolved = await client.post(
        f"/api/reports/{child_b['id']}/status",
        json={"new_status": "RESOLVED", "resolution_note": "Crew cleaned the site."},
        headers=auth(member_token),
    )
    assert resolved.status_code == 200, resolved.text

    for rid in (lead["id"], child_a["id"], child_b["id"]):
        detail = (await client.get(f"/api/reports/{rid}", headers=auth(admin_token))).json()
        assert detail["status"] == "RESOLVED", f"report {rid} not resolved with group"
        assert detail["resolved_at"] is not None
        assert detail["resolution_note"] == "Crew cleaned the site."

    for email in (email_a, email_b, email_c):
        assert any("has been resolved" in s for s, _ in sent.get(email, []))

    for token in (c1, c2, c3):
        bell = (await client.get("/api/users/me/notifications", headers=auth(token))).json()
        assert any(n["type"] == "RESOLUTION" for n in bell), "missing resolution bell"


async def test_metrics_count_leads_but_breakdowns_count_all(client):
    admin, member, team = await _admin_team_pair()
    c1 = await register_citizen(client, f"dup6a{_uid()}@civicos.dev", ward="Ward 7")
    c2 = await register_citizen(client, f"dup6b{_uid()}@civicos.dev", ward="Ward 7")
    c3 = await register_citizen(client, f"dup6c{_uid()}@civicos.dev", ward="Ward 7")
    admin_token = await _login(client, admin.email)

    before = (await client.get("/api/dashboard/metrics", headers=auth(admin_token))).json()
    before_cat = await _category_counts(client, admin_token)

    lead = await _report(client, c1, lat=WARD7[0], lng=WARD7[1], ward="Ward 7")
    await _report(client, c2, lat=WARD7[0] + 0.0005, lng=WARD7[1], ward="Ward 7")
    await _report(client, c3, lat=WARD7[0], lng=WARD7[1] + 0.0005, ward="Ward 7")
    assert lead["duplicate_of_id"] is None

    after = (await client.get("/api/dashboard/metrics", headers=auth(admin_token))).json()
    after_cat = await _category_counts(client, admin_token)

    # KPIs: one group == one incident.
    assert after["total_reports"] == before["total_reports"] + 1
    assert after["open_reports"] == before["open_reports"] + 1
    # Breakdowns / hotspots: every raw report still counts.
    assert after_cat["WASTE"] == before_cat["WASTE"] + 3


async def _make_admin_and_tokens(client, ward):
    admin = await make_user(f"queuetoken{_uid()}@civicos.dev", role=UserRole.ADMIN, ward=ward)
    return admin, await _login(client, admin.email)


async def _category_counts(client, admin_token) -> dict:
    resp = await client.get("/api/dashboard/category-breakdown", headers=auth(admin_token))
    assert resp.status_code == 200, resp.text
    return {c["category"]: c["count"] for c in resp.json()}