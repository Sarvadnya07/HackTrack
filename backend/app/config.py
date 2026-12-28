"""Validated application settings. Development secrets are process-local."""

import secrets
from ipaddress import ip_network
from typing import Literal, Optional
from urllib.parse import urlparse

from pydantic import Field, SecretStr, model_validator
from pydantic import ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


_PLACEHOLDERS = {
    "changeme", "change_me", "secret", "jwt_secret", "your-secret-key",
    "development-secret", "password", "test-secret", "",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = "HackTrack API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "development"
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    ALLOWED_ORIGINS: list[str] = ["http://localhost:3000", "https://hacktrack.app"]

    DATABASE_URL: str = "postgresql+asyncpg://hacktrack:password@localhost:5432/hacktrack"
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_ECHO: bool = False
    REDIS_URL: str = "redis://localhost:6379/0"
    REDIS_CONNECT_TIMEOUT_SECONDS: float = Field(default=2.0, gt=0, le=30)
    REDIS_SOCKET_TIMEOUT_SECONDS: float = Field(default=2.0, gt=0, le=30)
    AUTH_STATE_BACKEND: Literal["redis", "memory"] = "redis"
    AUTH_DEV_MEMORY_SINGLE_PROCESS: bool = False
    AUTH_DEV_MEMORY_SINGLE_WORKER: bool = False

    SECRET_KEY: Optional[SecretStr] = None
    ALGORITHM: Literal["HS256"] = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, gt=0, le=60 * 24 * 30)
    AUTH_COOKIE_NAME: str = "hacktrack_session"
    CSRF_COOKIE_NAME: str = "hacktrack_csrf"

    AUTH_LOGIN_RATE_LIMIT: int = Field(default=5, gt=0, le=1000)
    AUTH_LOGIN_RATE_WINDOW_SECONDS: int = Field(default=60, gt=0, le=86400)
    AUTH_REGISTER_RATE_LIMIT: int = Field(default=3, gt=0, le=1000)
    AUTH_REGISTER_RATE_WINDOW_SECONDS: int = Field(default=3600, gt=0, le=86400)
    TRUSTED_PROXY_IPS: str = ""

    OPENAI_API_KEY: Optional[str] = None
    GEMINI_API_KEY: Optional[str] = None
    AI_MODEL: str = "gpt-4o-mini"
    SCRAPER_INTERVAL_HOURS: int = 6
    SCRAPER_MAX_EVENTS: int = 500
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # ─── WorkOS AuthKit configuration ───────────────────────────
    # Server-side WorkOS identity verification. These values must match the
    # registered WorkOS Staging application (never Production during this task).
    WORKOS_AUTH_MODE: Literal["legacy", "parallel", "workos"] = "legacy"
    WORKOS_CLIENT_ID: Optional[str] = None
    WORKOS_ISSUER: Optional[str] = None
    WORKOS_JWKS_URL: Optional[str] = None
    WORKOS_ACCESS_TOKEN_TOLERANCE_SECONDS: int = Field(default=30, ge=0, le=300)
    WORKOS_JWKS_CACHE_TTL_SECONDS: int = Field(default=300, ge=30, le=86400)
    WORKOS_MANAGEMENT_API_KEY: Optional[SecretStr] = None
    WORKOS_LINK_INTENT_TTL_SECONDS: int = Field(default=300, ge=30, le=1800)
    WORKOS_LINK_REAUTH_MAX_AGE_SECONDS: int = Field(default=900, ge=60, le=86400)

    # ─── Map configuration ──────────────────────────────────────
    # Public vector-tile style URL. Replaceable without code changes.
    # No secret is required for a public style URL.
    MAP_STYLE_URL: str = "https://tiles.openfreemap.org/styles/liberty"
    # Attribution text displayed visibly on the map.
    MAP_ATTRIBUTION_HTML: str = (
        "&copy; <a href=\"https://openfreemap.org/\" target=\"_blank\" "
        "rel=\"noreferrer\">OpenFreeMap</a> &copy; "
        "<a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" "
        "rel=\"noreferrer\">OpenStreetMap</a> contributors"
    )
    # Maximum number of events returned by the map endpoint per request.
    MAP_RESULT_CAP: int = 200

    def __init__(self, **values):
        try:
            super().__init__(**values)
        except ValidationError:
            # Pydantic's detailed errors may include raw environment input. Never
            # allow signing material (or other configuration values) into logs.
            raise ValueError(
                "Invalid application configuration; review variable names and constraints. Values are omitted."
            ) from None

    @model_validator(mode="after")
    def validate_signing_secret(self):
        environment = self.ENVIRONMENT.lower().strip()
        if environment not in {"development", "test", "staging", "production"}:
            raise ValueError("ENVIRONMENT must be development, test, staging, or production")
        if not self.ALLOWED_ORIGINS or "*" in self.ALLOWED_ORIGINS:
            raise ValueError("ALLOWED_ORIGINS must contain explicit origins")
        if environment in {"staging", "production"} and any(
            not origin.startswith("https://") for origin in self.ALLOWED_ORIGINS
        ):
            raise ValueError("Staging and production origins must use HTTPS")
        if environment in {"staging", "production"} and self.DEBUG:
            raise ValueError("Debug mode must be disabled in staging and production")
        if environment in {"staging", "production"} and self.AUTH_STATE_BACKEND == "memory":
            raise ValueError("The memory authentication state backend is not allowed in staging or production")
        if environment in {"staging", "production"}:
            database_host = urlparse(self.DATABASE_URL).hostname
            loopback_hosts = {None, "localhost", "127.0.0.1", "::1"}
            redis_urls = [self.REDIS_URL, self.CELERY_BROKER_URL, self.CELERY_RESULT_BACKEND]
            if database_host in loopback_hosts or any(urlparse(value).hostname in loopback_hosts for value in redis_urls):
                raise ValueError("Staging and production require explicitly configured database and Redis hosts")
            if any(urlparse(value).scheme != "rediss" and not urlparse(value).password for value in redis_urls):
                raise ValueError("Production Redis must use TLS or authenticated access")

        if self.WORKOS_AUTH_MODE in {"parallel", "workos"}:
            if not self.WORKOS_CLIENT_ID or not self.WORKOS_CLIENT_ID.strip():
                raise ValueError("WORKOS_CLIENT_ID is required when WORKOS_AUTH_MODE is parallel or workos")
            if not self.WORKOS_ISSUER or not self.WORKOS_ISSUER.strip():
                raise ValueError("WORKOS_ISSUER is required when WORKOS_AUTH_MODE is parallel or workos")
            if not self.WORKOS_ISSUER.startswith("https://"):
                raise ValueError("WORKOS_ISSUER must use HTTPS")

        if self.WORKOS_MANAGEMENT_API_KEY is not None:
            mk = self.WORKOS_MANAGEMENT_API_KEY.get_secret_value()
            if mk and (mk.strip().lower() in _PLACEHOLDERS or len(mk.strip()) < 32):
                raise ValueError("WORKOS_MANAGEMENT_API_KEY must not be a placeholder and must be at least 32 characters")

        try:
            for proxy in self.TRUSTED_PROXY_IPS.split(","):
                if proxy.strip():
                    ip_network(proxy.strip(), strict=False)
        except ValueError:
            raise ValueError("TRUSTED_PROXY_IPS must contain valid IP addresses or CIDR ranges") from None
        secret = self.SECRET_KEY.get_secret_value() if self.SECRET_KEY else None
        if secret is None or not secret.strip():
            if environment in {"staging", "production"}:
                raise ValueError("SECRET_KEY must be configured for staging and production")
            self.SECRET_KEY = SecretStr(secrets.token_urlsafe(48))
            return self

        normalized = secret.strip().lower()
        if normalized in _PLACEHOLDERS or any(
            marker in normalized for marker in ("change_me", "changeme", "placeholder", "example")
        ):
            raise ValueError("SECRET_KEY must not be a placeholder")
        if len(secret) < 32 or len(set(secret)) < 8:
            raise ValueError("SECRET_KEY must contain at least 32 characters with sufficient variation")
        return self

    @property
    def jwt_secret(self) -> str:
        # Validation guarantees the field is set before application startup.
        assert self.SECRET_KEY is not None
        return self.SECRET_KEY.get_secret_value()

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() in {"staging", "production"}

    @property
    def trusted_proxy_networks(self):
        from ipaddress import ip_network

        networks = []
        for value in self.TRUSTED_PROXY_IPS.split(","):
            value = value.strip()
            if value:
                networks.append(ip_network(value, strict=False))
        return networks

    # ─── WorkOS helpers ─────────────────────────────────────────

    @property
    def workos_mode(self) -> str:
        return self.WORKOS_AUTH_MODE.lower().strip()

    @property
    def workos_enabled(self) -> bool:
        return self.workos_mode in {"parallel", "workos"}

    @property
    def workos_is_legacy_only(self) -> bool:
        return self.workos_mode == "legacy"

    @property
    def workos_jwks_url(self) -> Optional[str]:
        """Return the configured JWKS URL, or derive it from the issuer.

        WorkOS publishes JWKS at the issuer's well-known JWKS endpoint. When
        WORKOS_JWKS_URL is not explicitly set, derive it from WORKOS_ISSUER.
        """
        if self.WORKOS_JWKS_URL and self.WORKOS_JWKS_URL.strip():
            return self.WORKOS_JWKS_URL.strip()
        issuer = self.WORKOS_ISSUER
        if issuer and issuer.startswith("https://"):
            return issuer.rstrip("/") + "/.well-known/jwks.json"
        return None

    @property
    def workos_discovery_url(self) -> Optional[str]:
        """Return the OIDC discovery URL derived from the issuer."""
        issuer = self.WORKOS_ISSUER
        if issuer and issuer.startswith("https://"):
            return issuer.rstrip("/") + "/.well-known/openid-configuration"
        return None

    @property
    def workos_management_api_key(self) -> Optional[str]:
        if self.WORKOS_MANAGEMENT_API_KEY is None:
            return None
        return self.WORKOS_MANAGEMENT_API_KEY.get_secret_value()


settings = Settings()
