"""Request correlation IDs. Only a canonical UUID is accepted from a caller."""

from __future__ import annotations

import logging
import uuid

from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.logging_config import log_dependency_failure, request_id_var


def validated_request_id(value: str | None) -> str:
    if not value or len(value) > 36:
        return str(uuid.uuid4())
    try:
        parsed = uuid.UUID(value)
    except (ValueError, AttributeError):
        return str(uuid.uuid4())
    if str(parsed) != value.lower():
        return str(uuid.uuid4())
    return str(parsed)


class RequestIdMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        request_id = validated_request_id(request.headers.get("x-request-id"))
        request.state.request_id = request_id
        token = request_id_var.set(request_id)
        try:
            try:
                response = await call_next(request)
            except Exception as error:  # noqa: BLE001 - final safety boundary
                log_dependency_failure(
                    "request.unhandled",
                    "application",
                    error,
                    route=request.url.path,
                    method=request.method,
                    outcome="error",
                )
                response = JSONResponse({"detail": "Internal server error"}, status_code=500)
            response.headers["X-Request-ID"] = request_id
            return response
        finally:
            request_id_var.reset(token)


class _NoopLogger:
    @staticmethod
    def info(*_args, **_kwargs):
        return None


logging.getLogger(__name__).addHandler(logging.NullHandler())
