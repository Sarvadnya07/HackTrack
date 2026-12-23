# HackTrack Stabilization — Deferred Work Backlog

This backlog captures work intentionally **excluded** from the stabilization freeze.

## 1. Deferred WorkOS Authentication Workstream
All existing WorkOS AuthKit source code is preserved intact with `WORKOS_AUTH_MODE=legacy`.
- Complete dual-mode CSRF integration for WorkOS-authenticated unsafe requests.
- Execute real hosted WorkOS Staging login end-to-end verification.
- Verify WorkOS-to-FastAPI bearer token flow through `/api/backend/[...path]` in Staging.
- Complete remaining identity mapping / migration verification against live PostgreSQL.
- Plan controlled future Production cutover (requires separate approval).

## 2. Security & Dependency Hygiene (Completed / Remaining)
- ~~Upgrade `maplibre-gl` to remediate `GHSA-jrc7-96c5-q579`~~ — **DONE** (`maplibre-gl@5.24.2`, `react-map-gl@8.1.3` exact-pinned; prod audit `0 vulnerabilities`).
- ~~Run `pip-audit` against `requirements/base.txt`~~ — **DONE** (`No known vulnerabilities found`).
- ~~Upgrade `minimatch` from `11.0.5`~~ — **DONE** (`11.0.22`; full `npm audit` = `0 vulnerabilities`).
- ~~Upgrade `cross-spawn` from `7.0.6`~~ — **DONE** (`7.1.2`; full `npm audit` = `0 vulnerabilities`).
- ~~Upgrade Python dev-only dependencies (`anyio`, `pytest`, `black`)~~ — **DONE** (`anyio==4.14.2`, `pytest==9.0.3`, `pytest-asyncio==1.4.0`, `black==26.10.1`; `pip-audit -r requirements/dev.txt` returns `No known vulnerabilities found`; clean Python 3.12.10 venv passes `174/174` unit tests).
- Triage the `129` non-blocking ESLint warnings (unused icons, `<img>` vs `next/image`, `useMemo`/`useEffect` deps in non-core pages).
- Triage remaining Ruff style/modernization lint findings (`I001`, `UP045`, `B008`, `S110`, `DTZ003`).

## 3. Infrastructure & Test Debt
- Start isolated Docker test stack (`docker-compose.test.yml`) and run all `58` PostgreSQL and Redis integration tests.
- Update stale `alembic_version == "007_users_email_ci_unique"` assertions in `backend/tests/test_migrations_postgres_integration.py` to match current head `008_add_user_identities`.
- Run full Playwright E2E journeys (`auth`, `events`, `journey`, `profile`, `recommendations`, `saved-events`) and real-browser MapLibre WebGL rendering against running FastAPI + Next.js + PostgreSQL + Redis.
- Add Alembic `path_separator = os` configuration to clear deprecation warnings.

## 4. Product & Feature Enhancements (Frozen)
- Live LLM/RAG wiring in `backend/app/api/routes/chat.py` (currently returns mock responses).
- Any new discovery filters, recommendation models, map layers, social features, or UI redesigns.
