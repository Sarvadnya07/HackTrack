"""FastAPI application factory and runtime resource lifecycle."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.middleware.csrf import CSRFMiddleware
from app.api.middleware.rate_limit import AuthRateLimitMiddleware
from app.api.middleware.request_id import RequestIdMiddleware
from app.api.routes import admin, analytics, auth, chat, events, notifications, recommendations, search, submissions, users, workos_auth
from app.api.websocket import stream
from app.auth_state import create_auth_state
from app.config import settings
from app.core.exceptions import AuthError
from app.dependencies import DbDep, close_token_service
from app.logging_config import configure_logging, log_dependency_failure, log_event
from app.models import analytics as _analytics_model  # noqa: F401 - register ORM metadata
from app.models import event_submission as _submission_model  # noqa: F401 - register ORM metadata
from app.models import job_run as _job_run_model  # noqa: F401 - register ORM metadata
from app.models import notification as _notification_model  # noqa: F401 - register ORM metadata
from app.models import saved_event as _saved_event_model  # noqa: F401 - register ORM metadata


@asynccontextmanager
async def lifespan(app: FastAPI):
    auth_state = create_auth_state(settings)
    app.state.auth_state = auth_state
    if settings.AUTH_STATE_BACKEND == "memory":
        log_event(
            "DEVELOPMENT ONLY: process-local memory auth state is enabled. "
            "Rate limits and revocations are lost on restart and are not shared between processes.",
            operation="auth_state.startup",
            outcome="development_memory",
            level=30,
        )
    else:
        try:
            if not await auth_state.ping():
                log_event(
                    "Auth state backend ping did not succeed; see docs/development/auth-local-setup.md for local Redis or memory setup.",
                    operation="auth_state.startup",
                    outcome="unavailable",
                    level=30,
                )
        except Exception as error:  # noqa: BLE001 - startup diagnostic
            log_dependency_failure("auth_state.startup", "auth_state", error)
            log_event(
                "Redis auth state is unreachable; see docs/development/auth-local-setup.md for local Redis or memory setup.",
                operation="auth_state.startup",
                outcome="unavailable",
                level=30,
            )
    try:
        yield
    finally:
        try:
            await auth_state.close()
        except Exception as error:  # noqa: BLE001 - shutdown boundary
            log_dependency_failure("auth_state.shutdown", "auth_state", error, outcome="error")
        try:
            await close_token_service()
        except Exception:  # noqa: BLE001 - shutdown boundary
            pass


def create_app() -> FastAPI:
    configure_logging()
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="HackTrack developer opportunity intelligence API",
        docs_url="/docs" if settings.DEBUG else None,
        redoc_url="/redoc" if settings.DEBUG else None,
        lifespan=lifespan,
    )

    # Addition order is reversed at runtime: CORS -> request ID -> rate limit -> CSRF.
    app.add_middleware(CSRFMiddleware)
    app.add_middleware(AuthRateLimitMiddleware)
    app.add_middleware(RequestIdMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID", "X-CSRF-Token"],
        expose_headers=["X-Total-Count", "X-Page", "X-Request-ID", "Retry-After"],
    )

    @app.exception_handler(AuthError)
    async def auth_error_handler(_request: Request, exc: AuthError):
        payload: dict[str, str] = {"detail": exc.detail}
        if exc.code is not None:
            payload["code"] = exc.code
        return JSONResponse(payload, status_code=exc.status_code, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(_request: Request, exc: RequestValidationError):
        errors = []
        for item in exc.errors():
            location = [str(part) for part in item.get("loc", ()) if part not in {"body", "query", "path"}]
            errors.append({
                "field": ".".join(location) or "request",
                "message": str(item.get("msg", "Invalid value")),
                "type": str(item.get("type", "value_error")),
            })
        return JSONResponse({"detail": "Invalid request data", "errors": errors}, status_code=422)

    app.include_router(auth.router)
    app.include_router(workos_auth.router)
    app.include_router(admin.router)
    app.include_router(users.router)
    app.include_router(events.router)
    app.include_router(search.router)
    app.include_router(notifications.router)
    app.include_router(analytics.router)
    app.include_router(submissions.router)
    app.include_router(chat.router)
    app.include_router(stream.router)
    app.include_router(recommendations.router)

    def liveness_payload() -> dict:
        return {"status": "healthy", "version": settings.APP_VERSION, "environment": settings.ENVIRONMENT}

    @app.get("/health", tags=["system"])
    async def health_check():
        return JSONResponse(liveness_payload())

    @app.get("/health/live", tags=["system"])
    async def liveness():
        return JSONResponse(liveness_payload())

    @app.get("/health/ready", tags=["system"])
    async def readiness(request: Request, db: DbDep):
        checks = {"postgresql": "unavailable", "auth_state": "unavailable"}
        try:
            await db.execute(text("SELECT 1"))
            checks["postgresql"] = "ok"
        except Exception as error:  # noqa: BLE001 - readiness boundary
            log_dependency_failure(
                "health.readiness.postgresql", "postgresql", error, route="/health/ready", method="GET"
            )
        auth_state = getattr(request.app.state, "auth_state", None)
        try:
            if auth_state is None:
                raise RuntimeError("Auth state backend is not initialized")
            if await auth_state.ping():
                checks["auth_state"] = "ok"
        except Exception as error:  # noqa: BLE001 - readiness boundary
            log_dependency_failure(
                "health.readiness.auth_state", "auth_state", error, route="/health/ready", method="GET"
            )
        ready = all(value == "ok" for value in checks.values())
        return JSONResponse(
            {
                "status": "ready" if ready else "not_ready",
                "auth_state_backend": settings.AUTH_STATE_BACKEND,
                "checks": checks,
            },
            status_code=200 if ready else 503,
            headers={"Cache-Control": "no-store"},
        )

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG, log_level="info")
