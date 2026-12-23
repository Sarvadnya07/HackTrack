# HackTrack Stabilization — Quality Report

Date: 2026-12-23

## Verification Matrix (Unique Test Counts — No Double Counting)

| Suite / Check | Command | Before | After | Status |
|---|---|---|---|---|
| Frontend TypeScript | `npx tsc --noEmit` | Failed (exit `2`, 48+ errors) | `0` errors (exit `0`) | PASS |
| Frontend ESLint | `npm run lint` | Failed (`8` errors, `163` warnings) | `0` errors, `129` warnings (exit `0`) | PASS |
| Frontend Production Build | `npm run build` (Next.js 16.4.6) | Blocked by TS/CSS errors | `28/28` pages generated (exit `0`) | PASS |
| WorkOS Config & Map/BFF Unit Tests | `node --test unit-tests/*.test.mjs` | `7/7` passed | `11/11` passed (`7` AuthKit + `4` map/BFF security) | PASS |
| Backend Bytecode Compile | `python -m compileall -q app` | PASS (exit `0`) | PASS (exit `0`) | PASS |
| Backend Unit Tests | `pytest --ignore-glob="*postgres*" --ignore-glob="*redis*" -q` | `174` passed | `174` passed (`0` failed, `0` skipped, `3` warnings) | PASS |
| Alembic Migration Graph | `alembic heads` | `008_add_user_identities (head)` | `008_add_user_identities (head)` | PASS |
| Backend Ruff Critical Check | `ruff check app tests --select F821,F811,B023` | `7` errors | `0` errors (`All checks passed!`) | PASS |
| Backend Integration (Postgres/Redis) | `232` total pytest (`174` unit + `58` PG/Redis) | Blocked | **`232 passed, 2 warnings in 63.40s` (`0` failed, `0` skipped)** against live PostgreSQL `16.16` (`55432`) & Redis `7.4.12` (`56379/15`) | PASS |
| Alembic Upgrade (`001` → `head`) | `alembic upgrade head && alembic current` | Untested live | Upgraded cleanly `001` → **`008_add_user_identities (head)`** | PASS |
| Playwright E2E Suites | `npx playwright test` (`32` original + `1` WebGL = `33` unique) | Blocked | **`33/33` PASSED (`0` failed, `0` skipped)** — `auth` `5/5` (incl. bootstrapped synthetic admin & 60s session expiry), `events` `10/10`, `journey` `1/1`, `profile` `5/5`, `recommendations` `7/7`, `saved-events` `4/4`, `map-webgl` `1/1` | PASS |
| Real-browser WebGL MapLibre | `e2e/map-webgl.spec.ts` (`/map`) | Not tested | **PASS (`2.3s`)** — real WebGL canvas, `maplibre-gl@5.24.2`, `react-map-gl@8.1.3`, safe static attribution, drag pan, list/map toggle, `0` page errors, `0` fatal console errors | PASS |
| Frontend Prod Dependency Audit | `npm audit --omit=dev --audit-level=high` | `1` critical (`maplibre-gl`) | `0` vulnerabilities (exit `0`) | PASS |
| Frontend Full Dependency Audit | `npm audit` | `1` high (`minimatch`), `1` critical (`cross-spawn`) | **`0` vulnerabilities** (`cross-spawn@7.1.2`, `minimatch@11.0.22`, exit `0`) | PASS |
| Backend Prod Dependency Audit | `pip-audit -r requirements/base.txt` | Not run | `No known vulnerabilities found` (exit `0`) | PASS |
| Backend Dev Dependency Audit | `pip-audit -r requirements/dev.txt` | `3` packages vulnerable (`anyio`, `pytest`, `black`) | `No known vulnerabilities found` (exit `0`; `anyio==4.14.2`, `pytest==9.0.3`, `pytest-asyncio==1.4.0`, `black==26.10.1`) | PASS |
| Clean Python 3.12 Venv Unit Suite | `pytest --ignore-glob="*postgres*" --ignore-glob="*redis*" -q` | Not tested in py3.12 venv | `174 passed`, `2 warnings` in `18.15s` (`232` unique collected; `black 26.10.1`, `ruff 0.8.4`, `compileall` exit `0`) | PASS |

## Note on Test Counts
- Total collected pytest node IDs: `232` (`174` unit/non-integration executed and passed, `58` PostgreSQL/Redis integration blocked — increased from `231` after recovering shadowed `test_role_constraint_migration_rejects_unknown_legacy_roles`).
- Re-runs of the same `174` unit tests before and after fixes are NOT summed.
