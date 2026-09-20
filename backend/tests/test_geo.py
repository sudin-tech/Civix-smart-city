"""Ward derivation from coordinates (geolocation service + endpoints)."""

from __future__ import annotations

from app.services.geolocation import WARD_CENTROIDS, nearest_ward
from tests.helpers import auth, register_citizen, valid_waste_details

BASE_LAT, BASE_LNG = 27.7172, 85.3240


def test_nearest_ward_matches_centroid_labels():
    assert nearest_ward(BASE_LAT, BASE_LNG) == "Ward 1"
    assert {nearest_ward(lat, lng) for _, lat, lng in WARD_CENTROIDS} == {
        "Ward 1", "Ward 2", "Ward 3", "Ward 4", "Ward 5", "Ward 6", "Ward 7", "Ward 8",
    }


def test_nearest_ward_picks_closest_centroid():
    _, ward2_lat, ward2_lng = WARD_CENTROIDS[1]
    assert nearest_ward(ward2_lat, ward2_lng) == "Ward 2"


async def test_geo_endpoint_requires_auth(client):
    resp = await client.get("/api/geo/ward?latitude=27.7172&longitude=85.3240")
    assert resp.status_code == 401


async def test_geo_endpoint_derives_ward(client):
    token = await register_citizen(client, "geo1@civicos.dev")
    resp = await client.get("/api/geo/ward?latitude=27.7172&longitude=85.3240", headers=auth(token))
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["ward"] == "Ward 1"
    assert "approximation" in body["source"]


async def test_geo_endpoint_rejects_out_of_range(client):
    token = await register_citizen(client, "geo2@civicos.dev")
    resp = await client.get("/api/geo/ward?latitude=91&longitude=85.3", headers=auth(token))
    assert resp.status_code == 422


async def test_create_report_derives_ward_from_coords_when_omitted(client):
    token = await register_citizen(client, "geo3@civicos.dev", ward="Ward 5")
    resp = await client.post(
        "/api/reports",
        json={
            "category": "WASTE",
            "description": "Auto-ward server-side fallback check.",
            "details": valid_waste_details(),
            "latitude": BASE_LAT,
            "longitude": BASE_LNG,
        },
        headers=auth(token),
    )
    assert resp.status_code == 201, resp.text
    assert resp.json()["ward"] == "Ward 1"