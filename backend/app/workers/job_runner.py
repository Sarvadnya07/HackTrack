"""Durable async background job runner with retries, backoff, timeouts, and Postgres tracking."""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job_run import JobRun

logger = logging.getLogger("hacktrack.workers")

JobFunc = Callable[[AsyncSession], Awaitable[dict]]


async def run_job(
    db: AsyncSession,
    job_name: str,
    fn: JobFunc,
    *,
    max_retries: int = 2,
    timeout_seconds: float = 60.0,
    backoff_base_seconds: float = 0.5,
    idempotency_key: str | None = None,
) -> JobRun:
    """Execute a background job with advisory lock, retries, backoff, timeout, and DB tracking."""
    if idempotency_key:
        existing = (
            await db.execute(
                select(JobRun).where(
                    JobRun.idempotency_key == idempotency_key,
                    JobRun.status == "succeeded",
                )
            )
        ).scalar_one_or_none()
        if existing is not None:
            logger.info("Skipping already-succeeded job %s (idempotency_key=%s)", job_name, idempotency_key)
            return existing

    # Prevent duplicate concurrent execution of the same job across worker instances.
    lock_acquired = bool(
        (await db.execute(text("SELECT pg_try_advisory_lock(hashtext(:name))"), {"name": f"hacktrack:job:{job_name}"})).scalar()
    )
    if not lock_acquired:
        logger.info("Skipping job %s: already locked by another worker instance", job_name)
        skipped = JobRun(
            id=uuid.uuid4(),
            job_name=job_name,
            status="failed",
            attempts=1,
            started_at=datetime.now(timezone.utc),
            finished_at=datetime.now(timezone.utc),
            duration_ms=0,
            error="skipped_concurrent_lock",
        )
        return skipped

    run = JobRun(
        id=uuid.uuid4(),
        job_name=job_name,
        status="running",
        attempts=1,
        started_at=datetime.now(timezone.utc),
        idempotency_key=idempotency_key,
    )
    db.add(run)
    await db.commit()

    start = time.monotonic()
    last_error: str | None = None
    timed_out = False

    try:
        for attempt in range(1, max_retries + 2):
            run.attempts = attempt
            try:
                summary = await asyncio.wait_for(fn(db), timeout=timeout_seconds)
                run.status = "succeeded"
                run.summary = summary if isinstance(summary, dict) else {"result": str(summary)}
                run.error = None
                timed_out = False
                last_error = None
                break
            except TimeoutError:
                timed_out = True
                last_error = f"Job timed out after {timeout_seconds}s"
                logger.warning("Job %s attempt %d timed out", job_name, attempt)
                await db.rollback()
            except Exception as exc:  # noqa: BLE001 - job failure boundary
                timed_out = False
                last_error = f"{type(exc).__name__}: {exc}"
                logger.warning("Job %s attempt %d failed: %s", job_name, attempt, type(exc).__name__)
                await db.rollback()

            if attempt <= max_retries:
                await asyncio.sleep(backoff_base_seconds * (2 ** (attempt - 1)))

        if last_error is not None:
            run.status = "timed_out" if timed_out else "failed"
            run.error = last_error[:2000]

        run.finished_at = datetime.now(timezone.utc)
        run.duration_ms = int((time.monotonic() - start) * 1000)
        db.add(run)
        await db.commit()
        await db.refresh(run)
        return run
    finally:
        try:
            await db.execute(text("SELECT pg_advisory_unlock(hashtext(:name))"), {"name": f"hacktrack:job:{job_name}"})
        except Exception:  # noqa: BLE001 - best-effort unlock on session close
            pass
