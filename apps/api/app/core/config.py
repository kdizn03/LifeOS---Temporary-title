from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Support running `apps/api` independently or from monorepo root
_API_ROOT = Path(__file__).resolve().parents[2]
_REPO_ROOT = _API_ROOT.parents[1]

_DEV_DEFAULT_JWT_SECRET = "lifeos_dev_only_secret_key_change_me_at_least_32_chars_long"


class Settings(BaseSettings):
    """Environment-driven application configuration for LifeOS API."""

    model_config = SettingsConfigDict(
        env_file=(_REPO_ROOT / ".env", _API_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Application
    app_name: str = Field(default="LifeOS API")
    app_env: Literal["development", "staging", "production", "test"] = Field(default="development")
    app_debug: bool = Field(default=False)
    app_version: str = Field(default="0.1.0")
    api_v1_prefix: str = Field(default="/api/v1")
    api_host: str = Field(default="0.0.0.0")
    api_port: int = Field(default=8000, ge=1, le=65535)

    # Logging
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = Field(default="INFO")
    log_format: Literal["console", "json"] = Field(default="console")

    # Database (PostgreSQL + asyncpg)
    database_url: str = Field(
        default="postgresql+asyncpg://lifeos:lifeos_dev_change_me@localhost:5433/lifeos_dev"
    )
    db_pool_size: int = Field(default=5, ge=1, le=100)
    db_max_overflow: int = Field(default=10, ge=0, le=100)
    db_echo: bool = Field(default=False)

    # Redis & Celery
    redis_url: str = Field(default="redis://localhost:6379/0")
    celery_broker_url: str = Field(default="redis://localhost:6379/1")
    celery_result_backend: str = Field(default="redis://localhost:6379/2")

    # CORS
    cors_origins: str = Field(
        default="http://localhost:3000,http://localhost:8081,http://127.0.0.1:3000"
    )

    # Authentication & Security
    jwt_secret_key: SecretStr = Field(default=SecretStr(_DEV_DEFAULT_JWT_SECRET))
    jwt_algorithm: Literal["HS256", "HS384", "HS512"] = Field(default="HS256")
    jwt_issuer: str = Field(default="lifeos-api")
    jwt_audience: str = Field(default="lifeos-clients")
    access_token_expire_minutes: int = Field(default=15, ge=1, le=120)
    refresh_token_expire_days: int = Field(default=30, ge=1, le=90)

    # Web Auth Cookie & CSRF Settings
    auth_cookie_secure: bool = Field(default=False)
    auth_cookie_samesite: Literal["lax", "strict", "none"] = Field(default="lax")
    auth_cookie_domain: str | None = Field(default=None)
    auth_refresh_cookie_name: str = Field(default="lifeos_refresh_token")
    auth_csrf_cookie_name: str = Field(default="lifeos_csrf_token")

    # Authentication Rate Limiting
    auth_rate_limit_enabled: bool = Field(default=True)
    auth_rate_limit_window_seconds: int = Field(default=300, ge=10, le=3600)
    auth_rate_limit_login_max: int = Field(default=10, ge=1, le=1000)
    auth_rate_limit_register_max: int = Field(default=5, ge=1, le=1000)
    auth_rate_limit_refresh_max: int = Field(default=30, ge=1, le=1000)

    # AI Foundation (Backend only — never exposed to frontend clients)
    openai_api_key: SecretStr | None = Field(default=None)
    openai_default_model: str = Field(default="gpt-4o-mini")
    ai_enabled: bool = Field(default=False)

    @field_validator("api_v1_prefix")
    @classmethod
    def normalize_prefix(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized.startswith("/"):
            normalized = f"/{normalized}"
        return normalized.rstrip("/") or "/api/v1"

    @field_validator("openai_api_key", "auth_cookie_domain", mode="before")
    @classmethod
    def empty_string_to_none(cls, value: object) -> object:
        if isinstance(value, str) and value.strip() == "":
            return None
        return value

    @model_validator(mode="after")
    def validate_production_security(self) -> Settings:
        secret = self.jwt_secret_key.get_secret_value()
        if len(secret) < 32:
            raise ValueError("JWT_SECRET_KEY must be at least 32 characters long.")
        if self.app_env == "production":
            if secret == _DEV_DEFAULT_JWT_SECRET:
                raise ValueError(
                    "JWT_SECRET_KEY must be changed from the dev default in production."
                )
            if not self.auth_cookie_secure:
                raise ValueError("AUTH_COOKIE_SECURE must be true in production.")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_ai_available(self) -> bool:
        return bool(
            self.ai_enabled
            and self.openai_api_key
            and self.openai_api_key.get_secret_value()
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
