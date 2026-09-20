from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings, loaded from environment variables / backend/.env."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "CivicOS API"
    API_PREFIX: str = "/api"
    DEBUG: bool = False
    DEMO_MODE: bool = True

    # --- Database ---
    DATABASE_URL: str = "postgresql+asyncpg://civic:civic_dev_pass@localhost:5432/civicdb"

    # --- Auth ---
    JWT_SECRET: str = "dev-secret-change-me"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720

    # --- CORS ---
    FRONTEND_ORIGIN: str = "http://localhost:5173"

    # --- Uploads ---
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = 5
    ALLOWED_IMAGE_TYPES: str = "image/jpeg,image/png,image/webp"

    # --- External APIs ---
    WAQI_API_KEY: str = ""
    WAQI_LOCATION: str = "here"
    WEATHER_API_URL: str = "https://api.open-meteo.com/v1/forecast"

    # --- Email (SMTP) ---
    EMAIL_ENABLED: bool = False
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_STARTTLS: bool = True
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "CivicOS <no-reply@civicos.local>"

    # --- Seed ---
    SEED_PASSWORD: str = "demo1234"

    # --- Geolocation for seed ---
    DEFAULT_LAT: float = 27.7172
    DEFAULT_LNG: float = 85.3240

    @property
    def allowed_image_types(self) -> set[str]:
        return {t.strip().lower() for t in self.ALLOWED_IMAGE_TYPES.split(",") if t.strip()}

    @property
    def base_dir(self) -> Path:
        # backend/
        return Path(__file__).resolve().parent.parent.parent

    @property
    def uploads_abs_dir(self) -> Path:
        path = Path(self.UPLOAD_DIR)
        if path.is_absolute():
            return path
        return self.base_dir / path

    @property
    def sla_hours(self) -> dict[str, int]:
        # Priority level -> SLA hours
        return {"LOW": 72, "MEDIUM": 24, "HIGH": 12, "CRITICAL": 4}


def configure_logging(debug: bool = False) -> None:
    logging.basicConfig(
        level=logging.DEBUG if debug else logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )


@lru_cache
def get_settings() -> Settings:
    instance = Settings()
    configure_logging(instance.DEBUG)
    return instance


settings = get_settings()