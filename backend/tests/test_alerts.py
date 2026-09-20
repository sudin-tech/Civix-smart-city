"""Authority alerts fan out to citizens as in-app notifications."""

from __future__ import annotations

from app.core.enums import UserRole
from tests.helpers import auth, make_user, register_citizen, token_for


async def test_alert_reaches_citizen_notification_bell(client):
    citizen_token = await register_citizen(client, "alert1@civicos.dev")
    admin = await make_user("alertadmin1@civicos.dev", role=UserRole.ADMIN)
    admin_token = await token_for(client, "alertadmin1@civicos.dev")

    resp = await client.post(
        "/api/alerts",
        json={
            "title": "Flood warning",
            "message": "Heavy rainfall expected near the river banks.",
            "severity": "HIGH",
            "category": "FLOOD",
        },
        headers=auth(admin_token),
    )
    assert resp.status_code == 201, resp.text
    assert resp.json()["is_active"] is True

    bell = await client.get("/api/users/me/notifications", headers=auth(citizen_token))
    assert bell.status_code == 200, bell.text
    items = bell.json()
    assert any(
        n["title"] == "Flood warning" and n["body"].startswith("Heavy rainfall") for n in items
    )


async def test_alert_does_not_notify_admins_or_teams(client):
    citizen_token = await register_citizen(client, "alert2@civicos.dev")
    admin = await make_user("alertadmin2@civicos.dev", role=UserRole.ADMIN)
    admin_token = await token_for(client, "alertadmin2@civicos.dev")
    await make_user("alertteam2@civicos.dev", role=UserRole.TEAM_MEMBER)
    team_token = await token_for(client, "alertteam2@civicos.dev")

    await client.post(
        "/api/alerts",
        json={
            "title": "Air quality advisory",
            "message": "Smoke levels are elevated across the city.",
            "severity": "MEDIUM",
            "category": "GENERAL",
        },
        headers=auth(admin_token),
    )

    for tk in (admin_token, team_token):
        bell = await client.get("/api/users/me/notifications", headers=auth(tk))
        assert bell.status_code == 200, bell.text
        assert not any(
            n["title"] == "Air quality advisory" for n in bell.json()
        )

    bell = await client.get("/api/users/me/notifications", headers=auth(citizen_token))
    assert any(n["title"] == "Air quality advisory" for n in bell.json())


async def test_admin_can_delete_alert(client):
    admin = await make_user("alertadmin3@civicos.dev", role=UserRole.ADMIN)
    admin_token = await token_for(client, "alertadmin3@civicos.dev")

    created = await client.post(
        "/api/alerts",
        json={
            "title": "Temporary alert",
            "message": "To be removed soon.",
            "severity": "LOW",
            "category": "GENERAL",
        },
        headers=auth(admin_token),
    )
    assert created.status_code == 201, created.text
    alert_id = created.json()["id"]

    deleted = await client.delete(f"/api/alerts/{alert_id}", headers=auth(admin_token))
    assert deleted.status_code == 200, deleted.text

    listed = (await client.get("/api/alerts?current=false", headers=auth(admin_token))).json()
    assert all(a["id"] != alert_id for a in listed)


async def test_delete_alert_requires_admin_and_404(client):
    citizen_token = await register_citizen(client, "alert3@civicos.dev")
    resp = await client.delete("/api/alerts/1", headers=auth(citizen_token))
    assert resp.status_code == 403

    admin = await make_user("alertadmin4@civicos.dev", role=UserRole.ADMIN)
    admin_token = await token_for(client, "alertadmin4@civicos.dev")
    resp = await client.delete("/api/alerts/999999", headers=auth(admin_token))
    assert resp.status_code == 404