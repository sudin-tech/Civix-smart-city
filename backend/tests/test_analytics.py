"""Admin dashboard analytics endpoints."""

from __future__ import annotations

from itertools import count

from app.core.enums import UserRole
from tests.helpers import add_member_to_team, auth, make_team, make_user, register_citizen, valid_waste_details

_seed_seq = count(1)


async def _seed_full_cycle(client, admin, member, team, ward="Ward 4"):
    n = next(_seed_seq)
    citizen_token = await register_citizen(client, f"seed{n}@civicos.dev", ward=ward)
    admin_token = await _login(client, admin.email)
    member_token = await _login(client, member.email)

    report = await client.post("/api/reports", json={
        "category": "WASTE",
        "description": "Waste reported for analytics.",
        "details": {**valid_waste_details(), "blocking_road": "Yes", "size": "Very large"},
        "ward": ward,
    }, headers=auth(citizen_token))
    rid = report.json()["id"]

    await client.post(f"/api/reports/{rid}/assign", json={"team_id": team.id}, headers=auth(admin_token))
    for s in ("ACCEPTED", "IN_PROGRESS"):
        await client.post(f"/api/reports/{rid}/status", json={"new_status": s}, headers=auth(member_token))
    await client.post(
        f"/api/reports/{rid}/status",
        json={"new_status": "RESOLVED", "resolution_note": "Analytics cleanup done."},
        headers=auth(member_token),
    )
    await client.post(f"/api/reports/{rid}/verify", json={"approved": True}, headers=auth(citizen_token))
    return rid


async def test_metrics_shape(client):
    admin = await make_user("metricsadmin@civicos.dev", role=UserRole.ADMIN)
    member = await make_user("metricsmember@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team()
    await add_member_to_team(team.id, member)
    await _seed_full_cycle(client, admin, member, team)

    token = await _login(client, admin.email)
    resp = await client.get("/api/dashboard/metrics", headers=auth(token))
    assert resp.status_code == 200, resp.text
    body = resp.json()
    for key in ("total_reports", "open_reports", "verified_reports", "avg_resolution_seconds"):
        assert key in body, f"missing {key}"
    assert body["verified_reports"] >= 1


async def test_hotspots_and_breakdowns(client):
    admin = await make_user("hotadmin@civicos.dev", role=UserRole.ADMIN)
    member = await make_user("hotmember@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team()
    await add_member_to_team(team.id, member)
    await _seed_full_cycle(client, admin, member, team, ward="Ward 6")

    token = await _login(client, admin.email)
    hotspots = await client.get("/api/dashboard/hotspots", headers=auth(token))
    assert hotspots.status_code == 200, hotspots.text
    assert isinstance(hotspots.json(), list)

    by_cat = await client.get("/api/dashboard/category-breakdown", headers=auth(token))
    assert by_cat.status_code == 200
    cats = {c["category"]: c["count"] for c in by_cat.json()}
    assert cats.get("WASTE", 0) >= 1

    by_ward = await client.get("/api/dashboard/ward-breakdown", headers=auth(token))
    assert by_ward.status_code == 200
    assert any(w["ward"] == "Ward 6" for w in by_ward.json())


async def test_team_performance_includes_team(client):
    admin = await make_user("perfadmin@civicos.dev", role=UserRole.ADMIN)
    member = await make_user("perfmember@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team(name="Street Squad")
    await add_member_to_team(team.id, member)
    await _seed_full_cycle(client, admin, member, team, ward="Ward 5")

    token = await _login(client, admin.email)
    resp = await client.get("/api/dashboard/team-performance", headers=auth(token))
    assert resp.status_code == 200, resp.text
    teams = resp.json() if isinstance(resp.json(), list) else resp.json().get("teams", [])
    assert any(t.get("team") == "Street Squad" for t in teams)


async def test_environmental_impact(client):
    admin = await make_user("impadmin@civicos.dev", role=UserRole.ADMIN)
    member = await make_user("impmember@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team()
    await add_member_to_team(team.id, member)
    await _seed_full_cycle(client, admin, member, team)

    token = await _login(client, admin.email)
    resp = await client.get("/api/dashboard/environmental-impact", headers=auth(token))
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert "operational" in body and "estimates" in body
    assert body["estimates"]["waste_incidents_cleared"] >= 1


async def _login(client, email):
    from tests.helpers import token_for

    return await token_for(client, email)