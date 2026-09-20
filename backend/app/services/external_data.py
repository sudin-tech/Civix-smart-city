"""External environmental data (air quality + weather) with strict fallbacks.

Real providers (WAQI / Open-Meteo) are used when configured/reachable.
Anything not verified as live is returned with `is_demo=true` and an explicit
source, so the UI can label it as an estimate rather than impersonate live values.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.models.environment import AirQualitySnapshot

logger = logging.getLogger("civicos.external")


def aqi_category(aqi: int) -> str:
    if aqi <= 50:
        return "Good"
    if aqi <= 100:
        return "Moderate"
    if aqi <= 150:
        return "Unhealthy for sensitive groups"
    if aqi <= 200:
        return "Unhealthy"
    if aqi <= 300:
        return "Very unhealthy"
    return "Hazardous"


# US EPA AQI breakpoints (upper concentration bound per AQI band) for PM2.5 / PM10,
# both reported in µg/m³ which matches Open-Meteo's units.
_PM25_BREAKPOINTS = [12.0, 35.4, 55.4, 150.4, 250.4, 350.4, 500.4]
_PM10_BREAKPOINTS = [54, 154, 254, 354, 424, 504, 604]


def _epa_sub_index(value: float | None, breakpoints: list[float]) -> int | None:
    """US EPA AQI sub-index for a concentration in the given pollutant's units."""
    if value is None:
        return None
    aqi_low = [0, 50, 100, 150, 200, 300, 400]
    aqi_high = [50, 100, 150, 200, 300, 400, 500]
    bounds = [0.0] + breakpoints
    for i, upper in enumerate(breakpoints):
        if value <= upper:
            lo_c, hi_c = bounds[i], upper
            lo_a, hi_a = aqi_low[i], aqi_high[i]
            return int(round(lo_a + (hi_a - lo_a) * (value - lo_c) / (hi_c - lo_c)))
    return 500


async def _fetch_air_quality_openmeteo(lat: float | None, lng: float | None) -> dict | None:
    """Realtime AQI from Open-Meteo's Air Quality API (keyless, live US AQI)."""
    lat = lat or settings.DEFAULT_LAT
    lng = lng or settings.DEFAULT_LNG
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            resp = await client.get(
                "https://air-quality-api.open-meteo.com/v1/air-quality",
                params={
                    "latitude": lat,
                    "longitude": lng,
                    "current": (
                        "us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,"
                        "sulphur_dioxide,carbon_monoxide"
                    ),
                },
            )
            payload = resp.json()
        current = payload.get("current") or {}
        if not current:
            return None

        us_aqi = current.get("us_aqi")
        pollutants = {
            "PM2.5": current.get("pm2_5"),
            "PM10": current.get("pm10"),
            "O3": current.get("ozone"),
            "NO2": current.get("nitrogen_dioxide"),
            "SO2": current.get("sulphur_dioxide"),
            "CO": current.get("carbon_monoxide"),
        }
        pollutants = {k: v for k, v in pollutants.items() if v is not None}

        if us_aqi is None:
            sub_indices = [
                _epa_sub_index(pollutants.get("PM2.5"), _PM25_BREAKPOINTS),
                _epa_sub_index(pollutants.get("PM10"), _PM10_BREAKPOINTS),
            ]
            valid = [i for i in sub_indices if i is not None]
            if not valid:
                return None
            aqi = max(valid)
        else:
            aqi = int(round(us_aqi))

        return {
            "aqi": aqi,
            "category": aqi_category(aqi),
            "station": "Open-Meteo air quality",
            "pollutants": pollutants,
            "source": "Open-Meteo (open-meteo.com)",
            "sampled_at": datetime.now(timezone.utc),
            "is_demo": False,
        }
    except Exception as exc:  # network errors, non-JSON etc.
        logger.warning("Open-Meteo air quality fetch failed (%s).", exc)
        return None


async def _fetch_waqi(lat: float, lng: float) -> dict | None:
    key = settings.WAQI_API_KEY.strip()
    if not key:
        logger.info("WAQI_API_KEY not configured - using labeled demo AQI.")
        return None
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            resp = await client.get(
                f"https://api.waqi.info/feed/geo:{lat};{lng}/?token={key}"
            )
            payload = resp.json()
        if payload.get("status") != "ok" or not payload.get("data"):
            logger.warning("WAQI reported status != ok: %s", payload.get("status"))
            return None
        data = payload["data"]
        aqi = data.get("aqi")
        if aqi is None:
            return None
        station = None
        city = data.get("city")
        if isinstance(city, dict):
            station = city.get("name")
        pollutants = {}
        iaqi = data.get("iaqi") or {}
        mapping = {
            "pm25": "PM2.5", "pm10": "PM10", "o3": "O3", "no2": "NO2",
            "so2": "SO2", "co": "CO",
        }
        for key_, name in mapping.items():
            val = (iaqi.get(key_) or {}).get("v")
            if val is not None:
                pollutants[name] = val
        return {
            "aqi": aqi, "category": aqi_category(aqi), "station": station,
            "pollutants": pollutants, "source": "WAQI (aqicn.org)",
            "sampled_at": datetime.now(timezone.utc), "is_demo": False,
        }
    except Exception as exc:  # network errors, non-JSON etc.
        logger.warning("WAQI fetch failed (%s) - using labeled demo AQI.", exc)
        return None


async def _demo_aqi(db: AsyncSession, lat: float | None, lng: float | None) -> dict:
    """Clearly-labeled fallback AQI from the latest cached snapshot (seeded)."""
    result = await db.execute(
        select(AirQualitySnapshot).order_by(AirQualitySnapshot.id.desc()).limit(1)
    )
    snapshot = result.scalar_one_or_none()
    if snapshot is not None:
        return {
            "aqi": snapshot.aqi,
            "category": snapshot.category or aqi_category(snapshot.aqi),
            "station": snapshot.station,
            "pollutants": snapshot.pollutants or {},
            "source": snapshot.source,
            "sampled_at": snapshot.sampled_at,
            "is_demo": True,
            "location_label": snapshot.location_label,
        }
    # Deterministic demo fallback if nothing is cached yet.
    return {
        "aqi": 67,
        "category": aqi_category(67),
        "station": "Kathmandu (regional estimate)",
        "pollutants": {"PM2.5": 18, "PM10": 42, "O3": 31},
        "source": "regional estimate",
        "sampled_at": datetime.now(timezone.utc),
        "is_demo": True,
    }


async def get_air_quality(
    db: AsyncSession, lat: float | None = None, lng: float | None = None
) -> dict:
    # Source order: Open-Meteo (keyless, live) → WAQI (only when a key is set) → cached estimate.
    live = await _fetch_air_quality_openmeteo(lat, lng)
    if live is None and settings.WAQI_API_KEY.strip():
        live = await _fetch_waqi(lat, lng)
    if live is not None:
        snapshot = AirQualitySnapshot(
            latitude=lat, longitude=lng,
            location_label="Current location",
            aqi=live["aqi"], category=live["category"],
            pollutants=live["pollutants"], station=live["station"],
            source=live["source"], is_demo=False,
            sampled_at=live["sampled_at"],
        )
        db.add(snapshot)
        await db.commit()
        return {**live, "location_label": "Current location"}

    return await _demo_aqi(db, lat, lng)


async def get_weather(lat: float | None = None, lng: float | None = None) -> dict:
    lat = lat or settings.DEFAULT_LAT
    lng = lng or settings.DEFAULT_LNG
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            resp = await client.get(
                settings.WEATHER_API_URL,
                params={
                    "latitude": lat,
                    "longitude": lng,
                    "current": (
                        "temperature_2m,relative_humidity_2m,apparent_temperature,"
                        "is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m"
                    ),
                },
            )
            payload = resp.json()
        current = payload["current"]
        units = payload.get("current_units", {})
        return {
            "temperature_c": current["temperature_2m"],
            "feels_like_c": current["apparent_temperature"],
            "humidity_percent": current["relative_humidity_2m"],
            "precipitation_mm": current["precipitation"],
            "wind_speed_kmh": current["wind_speed_10m"],
            "wind_direction_deg": current["wind_direction_10m"],
            "weather_code": current["weather_code"],
            "is_day": current["is_day"],
            "units": units,
            "source": "Open-Meteo (open-meteo.com)",
            "is_demo": False,
            "sampled_at": datetime.now(timezone.utc),
        }
    except Exception as exc:
        logger.warning("Open-Meteo fetch failed (%s) - returning labeled demo weather.", exc)
        return {
            "temperature_c": 24.0,
            "feels_like_c": 25.0,
            "humidity_percent": 65,
            "precipitation_mm": 0.0,
            "wind_speed_kmh": 6.0,
            "wind_direction_deg": 120,
            "weather_code": 1,
            "is_day": True,
            "units": {},
            "source": "forecast estimate",
            "is_demo": True,
            "sampled_at": datetime.now(timezone.utc),
        }