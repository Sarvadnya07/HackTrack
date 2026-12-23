"""Structured, redacted application logging with request correlation."""

from __future__ import annotations

import json
import logging
from contextvars import ContextVar
from datetime import datetime, timezone

request_id_var: ContextVar[str | None] = ContextVar("request_id", default=None)

_EXTRA_FIELDS = (
    "request_id",
    "route",
    "operation",
    "dependency",
    "exception_class",
    "outcome",
    "method",
    "status_code",
)


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": request_id_var.get(),
        }
        for field in _EXTRA_FIELDS:
            value = getattr(record, field, None)
            if value is not None:
                payload[field] = value
        if payload["request_id"] is None and getattr(record, "request_id", None):
            payload["request_id"] = getattr(record, "request_id")
        return json.dumps(payload, default=str)


def configure_logging() -> None:
    root = logging.getLogger()
    if not any(getattr(handler, "_hacktrack_json", False) for handler in root.handlers):
        handler = logging.StreamHandler()
        handler.setFormatter(JsonFormatter())
        handler._hacktrack_json = True  # type: ignore[attr-defined]
        root.addHandler(handler)
    root.setLevel(logging.INFO)


def log_dependency_failure(
    operation: str,
    dependency: str,
    error: BaseException,
    *,
    route: str | None = None,
    method: str | None = None,
    outcome: str = "unavailable",
) -> None:
    logging.getLogger("hacktrack.dependencies").warning(
        "dependency_failure",
        extra={
            "operation": operation,
            "dependency": dependency,
            "exception_class": type(error).__name__,
            "route": route,
            "method": method,
            "outcome": outcome,
        },
    )


def log_event(message: str, *, operation: str, outcome: str, level: int = logging.INFO) -> None:
    logging.getLogger("hacktrack.security").log(
        level,
        message,
        extra={"operation": operation, "outcome": outcome},
    )
