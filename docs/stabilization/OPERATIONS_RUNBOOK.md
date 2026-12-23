# HackTrack — Operations Runbook

## 1. Health & Readiness Endpoints
- `GET /health` and `GET /health/live`: Liveness probe returning `200` with `status`, `version`, and `environment`.
- `GET /health/ready`: Readiness probe checking PostgreSQL (`SELECT 1`) and `auth_state.ping()` (Redis in staging/production). Returns `200` (`status: "ready"`) or `503` (`status: "not_ready"`) with `Cache-Control: no-store`.

## 2. Startup Checklist
1. Ensure PostgreSQL and TLS/authenticated Redis are reachable.
2. Verify required environment variables (do not print secret values):
   - Backend: `ENVIRONMENT`, `SECRET_KEY`, `DATABASE_URL`, `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`, `ALLOWED_ORIGINS`, `TRUSTED_PROXY_IPS`, `AUTH_STATE_BACKEND=redis`, `DEBUG=false`, `WORKOS_AUTH_MODE=legacy`.
   - Frontend: `NEXT_PUBLIC_API_URL`, `BACKEND_API_URL`, `APP_URL`, `NEXT_PUBLIC_MAP_STYLE_URL`.
3. Run database migrations: `alembic upgrade head` (single head: `008_add_user_identities`).
4. Start backend (`uvicorn app.main:app --host 0.0.0.0 --port 8000`) and frontend (`npm run start`).
5. Confirm `GET /health/ready` returns HTTP `200`.

## 3. Isolated Test Stack (Never Touch Local Port 5432)
```powershell
docker compose -f docker-compose.test.yml up -d
# Postgres: 127.0.0.1:55432 | Redis: 127.0.0.1:56379
docker compose -f docker-compose.test.yml down -v
```

## 4. Database Migrations & Rollback Safety
- Check current revision: `alembic current` and `alembic heads`.
- Always prefer **application rollback** over destructive schema rollback.
- **Do NOT downgrade** a data-bearing database past `008_add_user_identities` merely to return to legacy auth; retain WorkOS identity mapping rows intact.

## 5. Backup & Restore
- Take consistent PostgreSQL snapshots (`pg_dump -Fc`) before every production migration.
- Verify restores periodically into an isolated database before promoting.
- Redis holds ephemeral security state (rate limits and revoked JWT JTIs); on Redis loss, traffic fails closed (`503`) until Redis recovers.

## 6. Incident & Security Response
- Structured JSON logs include `request_id` (`X-Request-ID` response header), `operation`, `dependency`, `exception_class`, `route`, `method`, and `outcome`.
- Logs must never contain passwords, cookies, JWTs, CSRF tokens, API keys, or raw `Authorization` headers.
- For auth incidents: rotate `SECRET_KEY` (invalidates all legacy sessions immediately), inspect `hacktrack.security` and `hacktrack.dependencies` logs by `request_id`, and verify Redis connectivity.
