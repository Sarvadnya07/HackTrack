# Local authentication setup

This guide covers the backend authentication, CSRF and RBAC services. It is for local development only. Do not use development defaults in staging or production.

## Default local mode (recommended): PostgreSQL and Redis

1. Start PostgreSQL and Redis on loopback:

   ```bash
   docker compose up -d db redis
   ```

2. Create a local environment file from `.env.example`. Set `DB_PASSWORD` to match the local database password. Keep `AUTH_STATE_BACKEND=redis`.

3. Apply migrations from the `backend` directory:

   ```bash
   cd backend
   venv/Scripts/python -m alembic upgrade head
   ```

   On Linux or macOS, use `venv/bin/python` instead.

4. Start the backend on loopback:

   ```bash
   venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

5. Check readiness. Both checks must be `ok`:

   ```bash
   curl http://127.0.0.1:8000/health/ready
   ```

## Optional local mode: process-local memory auth state

Use this mode only when no Redis-compatible service is available. It keeps rate limits and revoked session IDs in one process. They disappear on restart and are not shared with another process. Old sessions also become invalid after restart because the development signing key is ephemeral by default.

Required settings:

```env
ENVIRONMENT=development
DEBUG=true
HOST=127.0.0.1
ALLOWED_ORIGINS=["http://localhost:3000"]
TRUSTED_PROXY_IPS=
AUTH_STATE_BACKEND=memory
AUTH_DEV_MEMORY_SINGLE_PROCESS=true
AUTH_DEV_MEMORY_SINGLE_WORKER=true
```

Start exactly one process and one worker. Do not pass `--workers` and do not use `--reload` in memory mode. Do not bind to `0.0.0.0`. Do not use this mode in Docker Compose, staging, production or through a remote proxy. The backend refuses unsafe configuration and prints a startup warning when enabled.

   ```bash
   venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

`http://localhost:3000` is the canonical local frontend origin (required to match the registered WorkOS Staging callback `http://localhost:3000/callback`). Do not mix `localhost` and `127.0.0.1` within one authentication flow; both sides must use `localhost` so cookies and allowed origins match.

Readiness checks the memory adapter rather than Redis in this mode. A missing Redis server is expected and does not make memory mode unready.

Redis remains the default and mandatory security state backend in staging and production. There is no automatic fallback from Redis to memory.

## Administrator bootstrap

Public registration always creates a `user`. To promote an existing local account, run the CLI from `backend`:

```bash
venv/Scripts/python -m app.cli bootstrap-admin person@example.test --confirm-email person@example.test
```

For a super administrator, add `--role super_admin`. The command requires the exact target email as confirmation, changes only an existing account, is idempotent and writes one audit record for an actual change. There is no HTTP role-change endpoint.

## Isolated security test services

Real-service tests use loopback ports only:

- PostgreSQL: `127.0.0.1:55432`, database `hacktrack_security_test`
- Redis: `127.0.0.1:56379`, database `15`

Start the disposable services:

```bash
docker compose -f docker-compose.test.yml up -d
```

Set the test URLs in the shell that runs pytest:

```bash
export HACKTRACK_TEST_DATABASE_URL='postgresql+asyncpg://hacktrack_test:test-only-password@127.0.0.1:55432/hacktrack_security_test'
export HACKTRACK_TEST_REDIS_URL='redis://127.0.0.1:56379/15'
```

Run tests from `backend`:

```bash
venv/Scripts/python -m pytest tests -q
```

Tests refuse non-loopback URLs and fixed non-test ports. Stop and remove the containers after testing:

```bash
docker compose -f docker-compose.test.yml down -v
```

## Health endpoints

- `GET /health` and `GET /health/live`: liveness only. No dependency checks.
- `GET /health/ready`: checks PostgreSQL and the selected auth-state backend. Returns 503 when a required check fails.
- Responses show only component status. Internal logs include a request ID, operation and exception class, without credentials or tokens.

## Bounded real-service verification

If Docker or a required service is unavailable, tests that need it are skipped or reported as BLOCKED. A skipped PostgreSQL or Redis test is not a passing integration test.
