"""Lightweight runnable scheduler CLI for HackTrack background jobs.

Usage:
    python -m app.workers.scheduler --once
    python -m app.workers.scheduler --job deadline_reminders
    python -m app.workers.scheduler --daemon --interval-seconds 3600
"""

from __future__ import annotations

import argparse
import asyncio
import logging
import signal

from app.database.session import AsyncSessionLocal
from app.workers.job_runner import run_job
from app.workers.jobs import JOB_REGISTRY

logger = logging.getLogger("hacktrack.scheduler")

DEFAULT_SCHEDULED_JOBS = (
    "detect_stale_events",
    "deadline_reminders",
    "saved_event_updates",
    "recommendation_alerts",
)


async def execute_jobs(job_names: list[str]) -> dict[str, str]:
    outcomes: dict[str, str] = {}
    async with AsyncSessionLocal() as db:
        for name in job_names:
            fn = JOB_REGISTRY.get(name)
            if fn is None:
                outcomes[name] = "unknown_job"
                continue
            run = await run_job(db, name, fn)
            outcomes[name] = run.status
            logger.info("Job %s finished with status=%s duration_ms=%s summary=%s", name, run.status, run.duration_ms, run.summary)
    return outcomes


async def run_daemon(job_names: list[str], interval_seconds: int) -> None:
    stop_event = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, stop_event.set)
        except NotImplementedError:  # Windows fallback
            pass

    logger.info("Scheduler started (interval=%ss, jobs=%s)", interval_seconds, ",".join(job_names))
    while not stop_event.is_set():
        await execute_jobs(job_names)
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=interval_seconds)
        except TimeoutError:
            continue
    logger.info("Scheduler shut down gracefully.")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    parser = argparse.ArgumentParser(description="HackTrack background job scheduler")
    parser.add_argument("--once", action="store_true", help="Run default maintenance jobs once and exit")
    parser.add_argument("--daemon", action="store_true", help="Run scheduled jobs continuously")
    parser.add_argument("--job", type=str, help=f"Run a single job: {', '.join(sorted(JOB_REGISTRY))}")
    parser.add_argument("--interval-seconds", type=int, default=3600)
    args = parser.parse_args()

    if args.job:
        asyncio.run(execute_jobs([args.job]))
    elif args.daemon:
        asyncio.run(run_daemon(list(DEFAULT_SCHEDULED_JOBS), max(60, args.interval_seconds)))
    else:
        asyncio.run(execute_jobs(list(DEFAULT_SCHEDULED_JOBS)))


if __name__ == "__main__":
    main()
