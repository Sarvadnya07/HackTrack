"""Genuine Redis integration tests for an isolated loopback server only.

Set HACKTRACK_TEST_REDIS_URL=redis://127.0.0.1:56379/15 and start a disposable
Redis 7 container. This file is skipped when that URL is absent or unsafe.
"""

import asyncio
import os
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

import pytest
from redis.asyncio import Redis

from app.auth_state import RedisAuthState

TEST_REDIS_URL = os.environ.get("HACKTRACK_TEST_REDIS_URL")
if TEST_REDIS_URL:
    parsed_test_url = urlparse(TEST_REDIS_URL)
    if (
        parsed_test_url.hostname not in {"127.0.0.1", "localhost"}
        or parsed_test_url.port != 56379
        or parsed_test_url.path.lstrip("/") != "15"
    ):
        raise RuntimeError("Refusing a non-isolated Redis test URL")

pytestmark = pytest.mark.skipif(not TEST_REDIS_URL, reason="isolated HACKTRACK_TEST_REDIS_URL is not configured")


async def flush_test_db():
    client = Redis.from_url(TEST_REDIS_URL, decode_responses=True)
    await client.flushdb()
    await client.aclose()


def test_real_redis_lua_rate_limit_is_atomic_under_concurrency():
    async def run():
        await flush_test_db()
        state = RedisAuthState(TEST_REDIS_URL, 0.5, 0.5)
        try:
            results = await asyncio.gather(
                *(state.check_rate_limit("/auth/register", "client-a", 10, 60) for _ in range(30))
            )
            assert sum(1 for allowed, _, _ in results if allowed) == 10
            denied = [retry for allowed, retry, _ in results if not allowed]
            assert denied and all(retry >= 1 for retry in denied)
        finally:
            await state.close()

    asyncio.run(run())


def test_real_redis_revocation_ttl_and_shared_clients():
    async def run():
        await flush_test_db()
        first = RedisAuthState(TEST_REDIS_URL, 0.5, 0.5)
        second = RedisAuthState(TEST_REDIS_URL, 0.5, 0.5)
        try:
            assert not await second.is_session_revoked("session-one")
            await first.revoke_session("session-one", 1)
            assert await second.is_session_revoked("session-one")
            await asyncio.sleep(1.1)
            assert not await second.is_session_revoked("session-one")
        finally:
            await first.close()
            await second.close()

    asyncio.run(run())


def test_real_redis_outage_and_recovery_are_bounded():
    async def run():
        await flush_test_db()
        state = RedisAuthState(TEST_REDIS_URL, 0.2, 0.2)
        control = Redis.from_url(TEST_REDIS_URL, decode_responses=True)
        try:
            sleep_task = None
            try:
                await control.execute_command("CLIENT", "PAUSE", "1200", "ALL")
            except Exception as pause_error:
                # The maintained Windows Redis 5 build lists CLIENT PAUSE but
                # rejects it. DEBUG SLEEP blocks the isolated server the same
                # way and is only used as a fallback in this test.
                if "unknown" not in str(pause_error).lower():
                    raise
                sleep_task = asyncio.create_task(control.execute_command("DEBUG", "SLEEP", "1.2"))
                await asyncio.sleep(0.1)
            started = time.monotonic()
            with pytest.raises(Exception):
                await state.is_session_revoked("during-outage")
            assert time.monotonic() - started < 1.0
            if sleep_task is not None:
                await sleep_task
            else:
                await asyncio.sleep(1.4)
            assert not await state.is_session_revoked("after-recovery")
        finally:
            await control.aclose()
            await state.close()

    asyncio.run(run())


def test_real_redis_rate_limit_is_consistent_across_processes():
    async def run():
        await flush_test_db()
        # A compact subprocess program avoids platform-specific multiprocessing start methods.
        program = "\n".join([
            "import asyncio, sys",
            "from app.auth_state import RedisAuthState",
            "async def main():",
            "    state = RedisAuthState(sys.argv[1], 0.5, 0.5)",
            "    allowed, retry, count = await state.check_rate_limit('/auth/register', 'shared-client', 1, 60)",
            "    await state.close()",
            "    print('allowed' if allowed else 'denied')",
            "asyncio.run(main())",
        ])
        backend_dir = str(Path(__file__).resolve().parents[1])
        env = {**os.environ, "PYTHONPATH": backend_dir}
        outputs = []
        for _ in range(2):
            completed = subprocess.run(
                [sys.executable, "-c", program, TEST_REDIS_URL],
                capture_output=True, text=True, check=True, env=env, timeout=30,
            )
            outputs.append(completed.stdout.strip())
        assert sorted(outputs) == ["allowed", "denied"]

    asyncio.run(run())
