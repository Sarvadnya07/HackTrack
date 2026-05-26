"""
HackTrack Backend — FastAPI Application Factory
Production-grade entry point with CORS, routers, lifespan, and middleware.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.api.routes import auth, events, chat, recommendations
from app.api.websocket import stream


# ─── Lifespan ─────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan handler.
    Runs startup tasks before yielding, then cleanup on shutdown.
    """
    # Startup
    print(f"🚀 HackTrack API v{settings.APP_VERSION} starting up...")
    print(f"   Environment : {settings.ENVIRONMENT}")
    print(f"   Debug mode  : {settings.DEBUG}")
    yield
    # Shutdown
    print("👋 HackTrack API shutting down...")


# ─── App Factory ──────────────────────────────────────────────

def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="HackTrack — AI-Powered Developer Operating System API",
        docs_url="/docs" if settings.DEBUG else None,
        redoc_url="/redoc" if settings.DEBUG else None,
        lifespan=lifespan,
    )

    # ── CORS Middleware ──────────────────────────────────────────
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        expose_headers=["X-Total-Count", "X-Page"],
    )

    # ── Routers ──────────────────────────────────────────────────
    app.include_router(auth.router)
    app.include_router(events.router)
    app.include_router(chat.router)
    app.include_router(stream.router)
    app.include_router(recommendations.router)

    # ── Health Check ─────────────────────────────────────────────
    @app.get("/health", tags=["system"])
    async def health_check():
        return JSONResponse(
            content={
                "status": "healthy",
                "version": settings.APP_VERSION,
                "environment": settings.ENVIRONMENT,
            }
        )

    return app


# Create the application instance
app = create_app()


# ─── Entrypoint ───────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level="info",
    )
