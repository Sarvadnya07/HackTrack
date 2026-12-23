import secrets

import pytest

from app.config import Settings


_PRODUCTION_SERVICES = {
    "DATABASE_URL": "postgresql+asyncpg://user@postgres:5432/hacktrack",
    "REDIS_URL": "rediss://redis.example:6380/0",
    "CELERY_BROKER_URL": "rediss://redis.example:6380/1",
    "CELERY_RESULT_BACKEND": "rediss://redis.example:6380/2",
}


def test_production_rejects_missing_signing_secret(monkeypatch):
    monkeypatch.delenv("SECRET_KEY", raising=False)
    with pytest.raises(ValueError, match="Values are omitted"):
        Settings(_env_file=None, ENVIRONMENT="production", SECRET_KEY=None, ALLOWED_ORIGINS=["https://hacktrack.app"], **_PRODUCTION_SERVICES)


@pytest.mark.parametrize("value", ["change-me-placeholder", "short", "x" * 64])
def test_rejects_placeholder_or_weak_secret(value):
    with pytest.raises(ValueError):
        Settings(_env_file=None, ENVIRONMENT="production", SECRET_KEY=value, ALLOWED_ORIGINS=["https://hacktrack.app"], **_PRODUCTION_SERVICES)


def test_accepts_strong_production_secret():
    config = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        SECRET_KEY=secrets.token_urlsafe(48),
        ALLOWED_ORIGINS=["https://hacktrack.app"],
        **_PRODUCTION_SERVICES,
    )
    assert config.is_production
    assert len(config.jwt_secret) >= 32


def test_development_generates_ephemeral_process_secret():
    config = Settings(_env_file=None, ENVIRONMENT="development", SECRET_KEY=None)
    assert len(config.jwt_secret) >= 32
    assert config.SECRET_KEY is not None


def test_invalid_environment_and_expiration_are_rejected():
    with pytest.raises(ValueError):
        Settings(_env_file=None, ENVIRONMENT="prodution", SECRET_KEY=None)
    with pytest.raises(ValueError):
        Settings(_env_file=None, ENVIRONMENT="development", SECRET_KEY=None, ACCESS_TOKEN_EXPIRE_MINUTES=0)
    with pytest.raises(ValueError):
        Settings(
            _env_file=None, ENVIRONMENT="production", SECRET_KEY=secrets.token_urlsafe(48),
            ALLOWED_ORIGINS=["http://localhost:3000"], **_PRODUCTION_SERVICES,
        )
    with pytest.raises(ValueError):
        Settings(
            _env_file=None, ENVIRONMENT="production", SECRET_KEY=secrets.token_urlsafe(48),
            ALLOWED_ORIGINS=["https://hacktrack.app"], DEBUG=True, **_PRODUCTION_SERVICES,
        )
    with pytest.raises(ValueError):
        Settings(
            _env_file=None, ENVIRONMENT="production", SECRET_KEY=secrets.token_urlsafe(48),
            ALLOWED_ORIGINS=["https://hacktrack.app"],
        )


def test_validation_error_does_not_echo_secret():
    supplied_secret = secrets.token_urlsafe(48)
    with pytest.raises(ValueError) as error:
        Settings(_env_file=None, ENVIRONMENT="production", SECRET_KEY=supplied_secret[:12], ALLOWED_ORIGINS=["https://hacktrack.app"], **_PRODUCTION_SERVICES)
    assert supplied_secret[:12] not in str(error.value)
