import asyncio
import secrets

import pytest

from app.auth_state import MemoryAuthState, create_auth_state, validate_memory_mode
from app.config import Settings


def memory_settings(**overrides):
    values = {
        "_env_file": None,
        "ENVIRONMENT": "development",
        "DEBUG": True,
        "HOST": "127.0.0.1",
        "ALLOWED_ORIGINS": ["http://127.0.0.1:3000"],
        "TRUSTED_PROXY_IPS": "",
        "AUTH_STATE_BACKEND": "memory",
        "AUTH_DEV_MEMORY_SINGLE_PROCESS": True,
        "AUTH_DEV_MEMORY_SINGLE_WORKER": True,
        "SECRET_KEY": None,
    }
    values.update(overrides)
    return Settings(**values)


def test_memory_backend_requires_all_explicit_guards():
    good = memory_settings()
    validate_memory_mode(good, environ={})
    assert isinstance(create_auth_state(good), MemoryAuthState)

    invalid_cases = [
        {"DEBUG": False},
        {"HOST": "0.0.0.0"},
        {"TRUSTED_PROXY_IPS": "10.0.0.0/8"},
        {"ALLOWED_ORIGINS": ["https://hacktrack.app"]},
        {"AUTH_DEV_MEMORY_SINGLE_PROCESS": False},
        {"AUTH_DEV_MEMORY_SINGLE_WORKER": False},
    ]
    for override in invalid_cases:
        with pytest.raises(ValueError, match="Unsafe development memory"):
            validate_memory_mode(memory_settings(**override), environ={})


@pytest.mark.parametrize("variable", ["WEB_CONCURRENCY", "UVICORN_WORKERS", "GUNICORN_WORKERS"])
def test_memory_backend_rejects_multiple_workers(variable):
    with pytest.raises(ValueError, match=variable):
        validate_memory_mode(memory_settings(), environ={variable: "2"})


@pytest.mark.parametrize("environment", ["staging", "production"])
def test_memory_backend_is_rejected_outside_development(environment):
    with pytest.raises(ValueError):
        Settings(
            _env_file=None,
            ENVIRONMENT=environment,
            DEBUG=False,
            SECRET_KEY=secrets.token_urlsafe(48),
            ALLOWED_ORIGINS=["https://hacktrack.app"],
            AUTH_STATE_BACKEND="memory",
            DATABASE_URL="postgresql+asyncpg://user@postgres:5432/hacktrack",
            REDIS_URL="rediss://redis.example:6380/0",
            CELERY_BROKER_URL="rediss://redis.example:6380/1",
            CELERY_RESULT_BACKEND="rediss://redis.example:6380/2",
        )


def test_redis_is_the_default_backend():
    config = Settings(_env_file=None, SECRET_KEY=None)
    assert config.AUTH_STATE_BACKEND == "redis"


@pytest.mark.asyncio
async def test_memory_rate_limit_is_atomic_and_expires():
    state = MemoryAuthState()

    async def attempt():
        return await state.check_rate_limit("/auth/register", "client", 5, 1)

    results = await asyncio.gather(*(attempt() for _ in range(20)))
    assert sum(1 for allowed, _, _ in results if allowed) == 5
    denied = [retry for allowed, retry, _ in results if not allowed]
    assert all(retry >= 1 for retry in denied)
    await asyncio.sleep(1.05)
    allowed, _, _ = await state.check_rate_limit("/auth/register", "client", 5, 1)
    assert allowed


@pytest.mark.asyncio
async def test_memory_revocation_expires_and_is_shared_within_process():
    state = MemoryAuthState()
    await state.revoke_session("token-id", 1)
    assert await state.is_session_revoked("token-id")
    await asyncio.sleep(1.05)
    assert not await state.is_session_revoked("token-id")
    await state.revoke_session("other", 60)
    assert await state.is_session_revoked("other")
