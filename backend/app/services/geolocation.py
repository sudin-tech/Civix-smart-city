"""Geo helpers: coordinate → ward derivation and haversine distance.

CivicOS seeds a single municipality (Kathmandu, 8 wards) without formal ward
boundary polygons, so ward lookup uses nearest-centroid matching against the
same ward centres the seed data fans out from (see seed.ward_shift offsets).
Results are deliberately labelled as approximations by the API.
"""

from __future__ import annotations

import math

_BASE_LAT = 27.7172
_BASE_LNG = 85.3240

# Same offsets used by backend/app/seed.py ward_shift().
_WARD_OFFSETS: list[tuple[float, float]] = [
    (0.0, 0.0),
    (0.012, -0.015),
    (-0.014, 0.010),
    (0.009, 0.020),
    (-0.022, -0.018),
    (0.018, -0.032),
    (-0.005, 0.026),
    (0.026, 0.012),
]

WARD_CENTROIDS: list[tuple[str, float, float]] = [
    (f"Ward {index + 1}", _BASE_LAT + dlat, _BASE_LNG + dlng)
    for index, (dlat, dlng) in enumerate(_WARD_OFFSETS)
]


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance between two points in kilometres."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def nearest_ward(latitude: float, longitude: float) -> str | None:
    """Best-effort ward label for a coordinate (nearest seeded centroid)."""
    best_label: str | None = None
    best_dist = float("inf")
    for label, lat, lng in WARD_CENTROIDS:
        dist = haversine_km(latitude, longitude, lat, lng)
        if dist < best_dist:
            best_label, best_dist = label, dist
    return best_label