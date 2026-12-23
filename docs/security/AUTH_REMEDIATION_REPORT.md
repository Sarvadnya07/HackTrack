# HackTrack Auth, RBAC and Registration Remediation Report

Date: 2026-12-16
Branch: `master` at `ffe0feb` with existing uncommitted work preserved.
No commit, push, deploy, reset, stash or branch switch was performed.

## 1. Root cause of HTTP 503

The registration handler was not the source. The failure happened before it:

1. Browser requests `GET /auth/csrf` and then `POST /auth/register` with cookies, `Origin` and `X-CSRF-Token`.
2. CORS, request-ID, rate-limit and CSRF middleware run in that order.
3. `AuthRateLimitMiddleware.dispatch` in `backend/app/api/middleware/rate_limit.py` calls the selected auth-state backend.
4. Redis was unreachable at the default local URL. The Redis client had no startup check and no explicit timeouts.
5. The rate limiter converted the Redis error to `503 {"detail":"Authentication temporarily unavailable"}`. The route, PostgreSQL lookup, password hashing, insert and cookie code never ran.

Live confirmation against the updated backend with Redis and the configured PostgreSQL database unavailable returned:

- `POST /auth/register`: HTTP 503, `Retry-After: 5`, valid `X-Request-ID` echoed.
- Structured warning: `operation=auth.rate_limit.check`, `dependency=auth_state`, `exception_class=TimeoutError`, request ID present. No URL, token, cookie or password was logged.
- `GET /health/live`: HTTP 200.
- `GET /health/ready`: HTTP 503 with `postgresql=unavailable`, `auth_state=unavailable`.

The production behavior remains fail closed. The local development path is now explicit: use Redis, or enable the guarded memory backend.

## 2. Registration request and transaction trace

Current request lifecycle:

`join page -> authApi.register -> GET /auth/csrf -> CSRF cookie -> POST /auth/register with X-CSRF-Token -> CORS -> RequestId -> AuthRateLimit -> CSRF -> schema validation -> password validation/hash -> PostgreSQL lookup -> insert + flush -> build JWT/CSRF/response in memory -> commit -> set HttpOnly and CSRF cookies -> 201`.

Transaction boundaries:

- Rate-limit or CSRF failure happens before database work.
- Password hashing and schema validation happen before insert.
- User insert and flush happen inside one transaction. The server assigns `user`; request role fields are rejected with 422.
- JWT, CSRF and response values are built before commit. Any failure there rolls back the uncommitted user.
- Commit is the last fallible registration operation. After commit there are no database, Redis or external calls. Cookie setting changes response headers in memory.
- A unique-email conflict, including a concurrent race, rolls back and returns 409.
- A database error rolls back and returns 503.
- A client disconnect after commit leaves the user persisted. A retry returns 409. No compensating delete was added because it could delete a valid committed account.
- No active-session table or registration-time Redis session write was added. JWTs remain stateless; Redis stores only rate-limit keys and logout revocations.

## 3. Implemented changes

### Reliability and diagnostics

- `backend/app/auth_state.py`: shared rate-limit and revocation interface; Redis default with connect/socket timeouts; explicit guarded memory backend; no automatic fallback.
- `backend/app/api/middleware/rate_limit.py`: uses the shared interface; logs dependency failures; returns 503 with `Retry-After`.
- `backend/app/dependencies.py`: session revocation and account lookup fail closed with 503 on dependency errors.
- `backend/app/api/routes/auth.py`: pre-commit session preparation, controlled rollback, DB failure handling, normalized email lookup, login/session/logout hardening.
- `backend/app/api/middleware/request_id.py`: accepts canonical UUID only; replaces bad or long values; returns generated UUID.
- `backend/app/logging_config.py`: JSON logs with request ID, operation, dependency, exception class and outcome; no request bodies or credentials.
- `backend/app/config.py`: auth-state selector, Redis timeouts, memory flags, staging/production memory rejection.

### Memory-mode guards

Memory mode requires all of: development environment, `DEBUG=true`, loopback bind host, empty trusted proxies, loopback allowed origins, explicit single-process and single-worker flags, and known worker environment values unset or `1`. Startup refuses other configurations and logs a warning when enabled. Startup state is empty; the ephemeral development signing key also invalidates old sessions after restart.

### RBAC and administration

- `backend/app/core/permissions.py`: `user`, `admin`, `super_admin`; static permission map; deny by default; dependencies for active user, role and permission.
- `backend/app/api/routes/admin.py`: `GET /admin/users` with pagination and safe fields only.
- `backend/app/cli.py`: CLI-only bootstrap for an existing account with exact email confirmation, idempotency and audit record on actual change.
- `backend/app/models/user.py`: role check constraint and server default `user`.
- `backend/app/models/admin_audit.py`: actor, action, target type, target ID and timestamp.
- `backend/app/schemas/user.py`: unknown-field rejection on registration, login and profile update; safe 422 API contract.
- `backend/app/main.py`: mounts admin router; adds safe validation errors; separates liveness and readiness.

### Frontend

- `frontend/src/services/api.ts`: safe status-specific messages; one CSRF retry with a fresh timeout; no logout on 503.
- `frontend/src/app/(app)/layout.tsx`: dependency outage shows retry state without logout or `/join` redirect.
- `frontend/src/components/admin/AdminGuard.tsx` and `frontend/src/app/(admin)/layout.tsx`: admin route guard with loading, forbidden and unavailable states.
- `frontend/src/components/PortalLayout.tsx`: admin link shown only to admin roles and points to `/overview`.
- `frontend/src/types/index.ts`: role union includes `super_admin`.
- Playwright setup now waits for `/health/ready`; tests include normal-user admin denial and gated admin access.

## 4. Database migrations

Observed history before changes: one revision, `001`, `down_revision=None`.

Added linear revisions:

- `002_role_constraint`: preflights `users.role`; aborts with role counts if any unknown value exists; adds `ck_users_role_valid`. It does not update, auto-promote or delete users.
- `003_admin_audit`: creates `admin_audit_logs` and indexes.

`alembic heads` reports `003_admin_audit (head)`. No production migration was run.

## 5. Verification status

| Area | Status | Evidence |
| --- | --- | --- |
| 503 root cause and redacted diagnostics | PASS | Live POST returned 503 with `TimeoutError` log and matched request ID |
| Liveness and readiness separation | PASS | Live `/health/live` 200; live `/health/ready` 503 with safe component states |
| Registration/auth/RBAC unit and contract tests | PASS | 66 passed |
| Frontend TypeScript | PASS | `npx tsc --noEmit` |
| Frontend ESLint | PASS | 0 errors; 155 existing warnings |
| Frontend production build | PASS | Next.js build, 25 pages |
| Playwright test discovery | PASS | 5 tests listed |
| Compose config validation | PASS | main and test Compose files valid |
| Diagnostic request ID and log redaction | PASS | Unit tests and live request |
| PostgreSQL integration tests | BLOCKED | Docker daemon unavailable; isolated test port not available; 8 tests skipped |
| Redis Lua/TTL/concurrency/process/outage tests | BLOCKED | Docker daemon unavailable; isolated Redis port not available; 4 tests skipped |
| Migration upgrade tests | BLOCKED | Requires isolated PostgreSQL on port 55432; skipped |
| Browser registration/login/admin E2E | BLOCKED | Requires isolated PostgreSQL, Redis, backend and frontend services |
| Registration acceptance against real services | BLOCKED | No real PostgreSQL + Redis registration was observed |
| RBAC real PostgreSQL acceptance | BLOCKED | Endpoint tests pass with a fake DB; real PostgreSQL endpoint test was not run |
| Production readiness | NOT TESTED | No staging/production deployment or production data test |

Skipped tests are not counted as passing integration tests.

### Live verification defect found and fixed

- File: `backend/app/main.py`, readiness endpoint.
- Cause: raw `asyncpg.InvalidPasswordError` escaped the `SQLAlchemyError` catch and returned 500.
- Impact: readiness could return 500 instead of 503 on a database authentication failure.
- Fix: catch dependency errors at the readiness boundary. Also widened DB boundaries in auth dependencies and routes to fail closed with 503.
- Evidence: live readiness now returns 503 with safe checks; regression test added; full unit suite passes.

## 6. Remaining risks

- Real PostgreSQL, Redis and browser verification was not possible because Docker Desktop's daemon was unavailable. Start the test services and run the gated suites before claiming end-to-end acceptance.
- Docker Compose files reference backend/frontend Dockerfiles that are not present in this working tree. Compose config validation passes, but image builds were not tested.
- Existing users with mixed-case duplicate emails could still conflict with the app-level lowercase lookup. Migration `002` does not add a functional case-insensitive unique index.
- Email uniqueness is enforced by the database unique constraint on the normalized value written by the API. Direct database inserts outside the API must also normalize email.
- The admin area beyond `GET /admin/users` remains UI/mock functionality. Only this API is backend-authorized.
- The memory backend is single-process and non-persistent. It must never be used in staging or production.
- The frontend admin console was not viewed in a browser. UI behavior is not visually verified.
- Production readiness is not claimed. No production migration, deploy or secret change occurred.

## 7. Recommended next milestone

1. Start the disposable PostgreSQL and Redis services from `docker-compose.test.yml`.
2. Run the 12 gated tests, confirm zero skipped real-service tests, and add real-process concurrency evidence to this report.
3. Start the backend and frontend on loopback, bootstrap a test admin through the CLI, and run all 5 Playwright tests.
4. Add these checks to CI with isolated service containers.
5. Only then evaluate staging deployment, with Redis mandatory and memory mode rejected.
