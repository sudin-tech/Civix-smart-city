"""Full lifecycle: recommendation → assign → accept → resolve → verify,
plus permission and transition rules."""

from __future__ import annotations

from app.core.enums import UserRole
from tests.helpers import (
    add_member_to_team,
    auth,
    make_team,
    make_user,
    register_citizen,
    valid_waste_details,
)


async def _create_report(client, token):
    resp = await client.post("/api/reports", json={
        "category": "WASTE",
        "description": "Illegal dumping blocking the access road.",
        "details": {
            **valid_waste_details(),
            "blocking_road": "Yes",
            "size": "Very large",
        },
        "latitude": 21.15,
        "longitude": 79.09,
        "ward": "Ward 2",
    }, headers=auth(token))
    assert resp.status_code == 201, resp.text
    return resp.json()


async def _recommendation(client, admin_token, rid):
    resp = await client.get(f"/api/reports/{rid}/recommendation", headers=auth(admin_token))
    assert resp.status_code == 200, resp.text
    return resp.json()


async def test_full_citizen_loop(client):
    admin = await make_user("flowadmin@civicos.dev", role=UserRole.ADMIN)
    team_lead = await make_user("flowlead@civicos.dev", role=UserRole.TEAM_MEMBER, full_name="Team Lead")
    team = await make_team(lead=team_lead)
    await add_member_to_team(team.id, team_lead)

    citizen_token = await register_citizen(client, "flow@civicos.dev", ward="Ward 2")

    report = await _create_report(client, citizen_token)
    rid = report["id"]
    admin_token = await login(client, admin.email)

    # Recommendation is explainable and points at our team.
    rec = await _recommendation(client, admin_token, rid)
    assert rec["recommendation"] is not None
    assert isinstance(rec["recommendation"]["score"], int)

    # Citizen cannot change status.
    blocked = await client.post(
        f"/api/reports/{rid}/status", json={"new_status": "ASSIGNED"}, headers=auth(citizen_token)
    )
    assert blocked.status_code == 403

    # Admin assigns.
    assigned = await client.post(
        f"/api/reports/{rid}/assign", json={"team_id": team.id, "note": "Priority 1"}, headers=auth(admin_token)
    )
    assert assigned.status_code == 200, assigned.text
    body = assigned.json()
    assert body["status"] == "ASSIGNED"
    assert body["assigned_team_id"] == team.id
    assert body["assigned_team"]["name"] == team.name

    # Non-assigned team member cannot accept.
    other = await make_user("otherteam@civicos.dev", role=UserRole.TEAM_MEMBER)
    other_team = await make_team(name="Unrelated Crew", department="ROADS")
    await add_member_to_team(other_team.id, other)
    denied = await client.post(
        f"/api/reports/{rid}/status", json={"new_status": "ACCEPTED"}, headers=auth(
            await login(client, other.email)
        )
    )
    assert denied.status_code == 403

    # Assigned team member drives to resolution.
    team_token = await login(client, team_lead.email)
    for status in ("ACCEPTED", "IN_PROGRESS"):
        resp = await client.post(
            f"/api/reports/{rid}/status", json={"new_status": status}, headers=auth(team_token)
        )
        assert resp.status_code == 200, resp.text

    resp = await client.post(
        f"/api/reports/{rid}/status",
        json={"new_status": "RESOLVED", "resolution_note": "Debris removed, site swept."},
        headers=auth(team_token),
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["status"] == "RESOLVED"
    assert resp.json()["resolution_note"] == "Debris removed, site swept."

    # Citizen verifies — loop closes.
    verified = await client.post(
        f"/api/reports/{rid}/verify", json={"approved": True, "note": "Looks clean."},
        headers=auth(citizen_token),
    )
    assert verified.status_code == 200, verified.text
    final = verified.json()
    assert final["status"] == "VERIFIED"
    assert final["verification_status"] == "VERIFIED"
    assert final["verified_at"] is not None

    # Terminal state rejects further transitions.
    post = await client.post(
        f"/api/reports/{rid}/status", json={"new_status": "ASSIGNED"}, headers=auth(admin_token)
    )
    assert post.status_code in (403, 422)


async def test_resolution_requires_note(client):
    admin = await make_user("noteadmin@civicos.dev", role=UserRole.ADMIN)
    member = await make_user("notemember@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team()
    await add_member_to_team(team.id, member)

    citizen_token = await register_citizen(client, "note@civicos.dev", ward="Ward 2")
    report = await _create_report(client, citizen_token)
    rid = report["id"]

    await client.post(f"/api/reports/{rid}/assign", json={"team_id": team.id}, headers=auth(
        await login(client, admin.email)))
    member_token = await login(client, member.email)
    await client.post(f"/api/reports/{rid}/status", json={"new_status": "ACCEPTED"}, headers=auth(member_token))
    await client.post(f"/api/reports/{rid}/status", json={"new_status": "IN_PROGRESS"}, headers=auth(member_token))
    resp = await client.post(f"/api/reports/{rid}/status", json={"new_status": "RESOLVED"}, headers=auth(member_token))
    assert resp.status_code == 422


async def test_citizen_notified_of_assignment_and_resolution(client, monkeypatch):
    from app.services import emails

    sent: dict[str, list[tuple[str, str]]] = {}

    async def fake_send(to_email: str, subject: str, body: str) -> bool:
        sent.setdefault(to_email, []).append((subject, body))
        return True

    monkeypatch.setattr(emails, "send_email", fake_send)

    admin = await make_user("nfnadmin@civicos.dev", role=UserRole.ADMIN)
    member = await make_user("nfnmember@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team()
    await add_member_to_team(team.id, member)

    citizen_token = await register_citizen(client, "nfn@civicos.dev", ward="Ward 2")
    report = await _create_report(client, citizen_token)
    rid = report["id"]

    admin_token = await login(client, admin.email)
    assigned = await client.post(
        f"/api/reports/{rid}/assign", json={"team_id": team.id, "note": "Go"}, headers=auth(admin_token)
    )
    assert assigned.status_code == 200, assigned.text

    bell = (await client.get("/api/users/me/notifications", headers=auth(citizen_token))).json()
    assert any(
        n["type"] == "ASSIGNMENT" and n["title"] == "Team assigned to your report" and team.name in n["body"]
        for n in bell
    )

    emails_to_citizen = sent.get("nfn@civicos.dev", [])
    assert any("assigned to fix the issue" in body for _, body in emails_to_citizen)

    member_token = await login(client, member.email)
    for s in ("ACCEPTED", "IN_PROGRESS"):
        resp = await client.post(
            f"/api/reports/{rid}/status", json={"new_status": s}, headers=auth(member_token)
        )
        assert resp.status_code == 200, resp.text

    resp = await client.post(
        f"/api/reports/{rid}/status",
        json={"new_status": "RESOLVED", "resolution_note": "Debris removed."},
        headers=auth(member_token),
    )
    assert resp.status_code == 200, resp.text

    bell = (await client.get("/api/users/me/notifications", headers=auth(citizen_token))).json()
    resolved = [n for n in bell if n["type"] == "RESOLUTION"]
    assert resolved and any("resolved" in n["body"] for n in resolved)

    emails_to_citizen = sent.get("nfn@civicos.dev", [])
    assert any("has been resolved" in subject.lower() or "resolved" in subject.lower() for subject, _ in emails_to_citizen)


async def test_illegal_transition_blocked(client):
    admin = await make_user("transadmin@civicos.dev", role=UserRole.ADMIN)
    citizen_token = await register_citizen(client, "trans@civicos.dev", ward="Ward 2")
    report = await _create_report(client, citizen_token)
    rid = report["id"]
    resp = await client.post(
        f"/api/reports/{rid}/status", json={"new_status": "IN_PROGRESS"}, headers=auth(
            await login(client, admin.email)
        )
    )
    assert resp.status_code == 403  # unassigned report: admin may not skip to IN_PROGRESS


async def test_dispute_reopens_loop(client):
    admin = await make_user("dispreadmin@civicos.dev", role=UserRole.ADMIN)
    member = await make_user("dispremember@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team()
    await add_member_to_team(team.id, member)

    citizen_token = await register_citizen(client, "dispute@civicos.dev", ward="Ward 2")
    report = await _create_report(client, citizen_token)
    rid = report["id"]

    admin_token = await login(client, admin.email)
    member_token = await login(client, member.email)
    await client.post(f"/api/reports/{rid}/assign", json={"team_id": team.id}, headers=auth(admin_token))
    for s in ("ACCEPTED", "IN_PROGRESS"):
        await client.post(f"/api/reports/{rid}/status", json={"new_status": s}, headers=auth(member_token))
    await client.post(
        f"/api/reports/{rid}/status", json={"new_status": "RESOLVED", "resolution_note": "Cleared."},
        headers=auth(member_token),
    )

    disputed = await client.post(
        f"/api/reports/{rid}/verify", json={"approved": False, "note": "Pile still there."},
        headers=auth(citizen_token),
    )
    assert disputed.status_code == 200
    body = disputed.json()
    assert body["verification_status"] == "DISPUTED"
    assert body["status"] == "RESOLVED"
    assert "Disputed" in (body.get("internal_notes") or "") or body["verification"]["note"] == "Pile still there."


async def test_only_reporter_can_verify(client):
    admin = await make_user("vrfadmin@civicos.dev", role=UserRole.ADMIN)
    member = await make_user("vrfmember@civicos.dev", role=UserRole.TEAM_MEMBER)
    team = await make_team()
    await add_member_to_team(team.id, member)

    owner_token = await register_citizen(client, "owner@civicos.dev", ward="Ward 2")
    stranger_token = await register_citizen(client, "stranger@civicos.dev", ward="Ward 2")
    report = await _create_report(client, owner_token)
    rid = report["id"]

    admin_token = await login(client, admin.email)
    member_token = await login(client, member.email)
    await client.post(f"/api/reports/{rid}/assign", json={"team_id": team.id}, headers=auth(admin_token))
    for s in ("ACCEPTED", "IN_PROGRESS"):
        await client.post(f"/api/reports/{rid}/status", json={"new_status": s}, headers=auth(member_token))
    await client.post(
        f"/api/reports/{rid}/status", json={"new_status": "RESOLVED", "resolution_note": "Done."},
        headers=auth(member_token),
    )

    denied = await client.post(
        f"/api/reports/{rid}/verify", json={"approved": True}, headers=auth(stranger_token)
    )
    assert denied.status_code == 403


async def login(client, email):
    from tests.helpers import token_for

    return await token_for(client, email)