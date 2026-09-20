"""Auth endpoints: register, login, token validation, role gating."""

from __future__ import annotations

from tests.helpers import auth, register_citizen, token_for


async def test_register_and_me(client):
    token = await register_citizen(client, "alice@civicos.dev")
    me = await client.get("/api/auth/me", headers=auth(token))
    assert me.status_code == 200
    body = me.json()
    assert body["email"] == "alice@civicos.dev"
    assert body["role"] == "CITIZEN"
    assert body["full_name"] == "Test Citizen"


async def test_register_rejects_duplicate_email(client):
    await register_citizen(client, "bob@civicos.dev")
    resp = await client.post("/api/auth/register", json={
        "email": "bob@civicos.dev",
        "password": "testpass1234",
        "full_name": "Bob Again",
    })
    assert resp.status_code == 409


async def test_register_rejects_weak_password(client):
    resp = await client.post("/api/auth/register", json={
        "email": "weak@civicos.dev",
        "password": "short",
        "full_name": "Weak Pass",
    })
    assert resp.status_code == 422


async def test_login_wrong_password(client):
    await register_citizen(client, "carol@civicos.dev")
    resp = await client.post("/api/auth/login", json={
        "email": "carol@civicos.dev",
        "password": "wrongpass123",
    })
    assert resp.status_code == 401


async def test_me_requires_token(client):
    resp = await client.get("/api/auth/me")
    assert resp.status_code == 401


async def test_invalid_token_rejected(client):
    resp = await client.get("/api/auth/me", headers=auth("not-a-jwt"))
    assert resp.status_code == 401


async def test_admin_login_flows(client):
    from app.core.enums import UserRole

    from tests.helpers import make_user, token_for

    await make_user("admin@civicos.dev", role=UserRole.ADMIN)
    token = await token_for(client, "admin@civicos.dev")
    me = await client.get("/api/auth/me", headers=auth(token))
    assert me.status_code == 200
    assert me.json()["role"] == "ADMIN"


async def test_citizen_cannot_hit_admin_metrics(client):
    token = await register_citizen(client, "eve@civicos.dev")
    resp = await client.get("/api/dashboard/metrics", headers=auth(token))
    assert resp.status_code == 403