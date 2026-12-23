"""Shared authentication and dependency-boundary exceptions."""

from __future__ import annotations

import errno

from fastapi import HTTPException, status
from sqlalchemy.exc import (
    DBAPIError,
    DisconnectionError,
    IntegrityError,
    InterfaceError,
    OperationalError,
    ProgrammingError,
    TimeoutError as SQLAlchemyTimeoutError,
)

_CONNECTION_ERRNOS = frozenset(
    code
    for code in (
        getattr(errno, "ECONNREFUSED", None),
        getattr(errno, "ECONNRESET", None),
        getattr(errno, "ECONNABORTED", None),
        getattr(errno, "ETIMEDOUT", None),
        getattr(errno, "EHOSTUNREACH", None),
        getattr(errno, "ENETUNREACH", None),
        getattr(errno, "ENOTCONN", None),
    )
    if code is not None
)


class AuthError(Exception):
    """Structured authentication or authorization failure for API responses."""

    def __init__(
        self,
        status_code: int,
        detail: str,
        *,
        code: str | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
        self.code = code
        self.headers = headers


def auth_unavailable() -> HTTPException:
    """Return a fail-closed 503 response without leaking internal dependency details."""
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Authentication temporarily unavailable",
        headers={"Retry-After": "5"},
    )


def is_database_unavailable(exc: BaseException) -> bool:
    """Return True only for genuine database availability or connection failures."""
    if isinstance(exc, (ProgrammingError, IntegrityError)):
        return False
    if isinstance(
        exc,
        (
            OperationalError,
            InterfaceError,
            DisconnectionError,
            SQLAlchemyTimeoutError,
            TimeoutError,
            ConnectionError,
        ),
    ):
        return True
    if isinstance(exc, DBAPIError):
        if getattr(exc, "connection_invalidated", False):
            return True
        orig = getattr(exc, "orig", None)
        if orig is not None and is_database_unavailable(orig):
            return True
        return False
    if isinstance(exc, OSError):
        return exc.errno in _CONNECTION_ERRNOS
    return False
