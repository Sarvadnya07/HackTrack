# HackTrack — Dependabot 18-PR Audit & Controlled Upgrade Plan

Date: 2026-12-23
Repository: `Sarvadnya07/HackTrack`
Base commit: `e0d32c2cc818450febf35f7dd2f831be36ecc067` (PR #2, #3, #4 merged)

> **Note:** On the base commit, `Full-Stack E2E CI` failed on `e2e/map-webgl.spec.ts:47` (strict-mode collision on the `OpenFreeMap` link inside MapLibre's `.maplibregl-ctrl-attrib` vs. the static attribution `<p>`). That selector is fixed in this governance branch. Do **not** merge any of the 18 Dependabot PRs until CI is green on `master` and each PR is reviewed individually.

## Complete 18-PR Triage Matrix

| PR | Package(s) | Current | Proposed | Upgrade Type | Breaking Risk | CI Status (at audit) | Recommended Action |
|---|---|---|---|---|---|---|---|
| #5 | `actions/setup-python` | `v5` | `v7` | Major (Action) | Low–Medium | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **ACCEPT AFTER CI** (test workflow run independently) |
| #6 | `github/codeql-action` | `v3` | `v4` | Major (Action) | Low–Medium | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **ACCEPT AFTER CI** (verify CodeQL SARIF upload) |
| #7 | `actions/setup-node` | `v4` | `v7` | Major (Action) | Low–Medium | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **ACCEPT AFTER CI** (verify npm cache & Node 22) |
| #8 | `python-minor-patch` group (18 updates: `fastapi`, `starlette`, `uvicorn`, `sqlalchemy` 2.0→2.1, `asyncpg`, `psycopg2-binary`, `alembic`, `pydantic`, `pydantic-settings`, `passlib` 1.7→1.9, `httpx`, `celery`, `python-dotenv`, `pytest`, `pytest-asyncio`, `anyio`, `black`, `ruff`) | See `requirements/` | See PR #8 diff | **Mixed Minor/Major** (`sqlalchemy` 2.0→2.1, `passlib` 1.7→1.9, `uvicorn` 0.32→0.58) | **High** (grouped runtime + dev) | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **SPLIT GROUP** (separate dev tools from core runtime & `sqlalchemy`/`uvicorn`/`pydantic`) |
| #9 | `pytest-cov` | `6.0.0` | `7.1.0` | Major (dev) | Low | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **ACCEPT AFTER CI** (dev-only) |
| #10 | `redis` (Python client) | `5.2.1` | `8.2.1` | Major (runtime) | **High** (3 major versions: 5→8) | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **DEFER / MIGRATE** (verify connection pool, Lua rate-limit, revocation & outage recovery vs Redis 7.4) |
| #11 | `types-passlib` | `1.7.7.20240819` | `1.7.7.20260211` | Patch (dev stubs) | Low | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **ACCEPT AFTER CI** (dev-only stubs) |
| #12 | `mypy` | `1.13.0` | `2.5.0` | Major (dev) | Medium | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **ACCEPT AFTER CI** (dev-only; run mypy if used in checks) |
| #13 | `frontend-minor-patch` group (18 updates: `@radix-ui/*`, `@tanstack/react-query`, `@workos-inc/authkit-nextjs` 4.6→4.7, `next` 16.4→16.5, `react` 19.0→19.3, `zustand`, `@playwright/test`, `@types/react*`, `autoprefixer`, `postcss`) | See `frontend/package.json` | See PR #13 diff | Minor/Patch | Low–Medium | **ALL 7/7 PASS** (incl. Frontend CI & Full-Stack E2E CI) | **ACCEPT AFTER CI** (rebase after CI fix; verify WorkOS disabled-mode tests) |
| #14 | `maplibre-gl` | `5.24.2` | `6.23.0` | Major (runtime) | **High** | **Frontend CI FAIL**, E2E FAIL | **REJECT WITH EVIDENCE / DEFER** (`5.24.2` already fixes `GHSA-jrc7-96c5-q579`; v6 breaks `react-map-gl@8.1.3` / CSS / types) |
| #15 | `eslint-config-next` | `15.5.18` | `16.5.3` | Major (dev) | High | **Frontend CI FAIL**, E2E FAIL | **ACCEPT AFTER MIGRATION** (aligns with Next.js 16; update ESLint flat config together) |
| #16 | `@types/node` | `22.19.19` | `26.6.12` | Major (dev) | Medium | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **DEFER** (CI runs Node `22`; keep `@types/node` aligned with runtime target) |
| #17 | `tailwind-merge` | `2.6.1` | `3.7.3` | Major (runtime) | Medium–High | Backend/Frontend/CodeQL/DepRev PASS; E2E FAIL (pre-existing locator) | **DEFER** (pair with Tailwind CSS v4 migration PR #21) |
| #18 | `typescript` | `5.9.3` | `7.1.2` | Major (dev) | **High** | **Frontend CI FAIL**, E2E FAIL | **DEFER** (wait for Next.js 16, ESLint, `@typescript-eslint` support) |
| #19 | `eslint` | `9.39.4` | `10.17.0` | Major (dev) | **High** | **Frontend CI FAIL**, E2E FAIL | **DEFER** (pair with `eslint-config-next` v16 & plugin compatibility) |
| #20 | `framer-motion` | `12.40.0` | `15.0.3` | Major (runtime) | Medium–High | Frontend CI PASS; E2E `IN_PROGRESS` | **NEEDS INVESTIGATION** (verify animation exports & runtime UI before upgrading) |
| #21 | `tailwindcss` | `3.4.19` | `4.3.5` | Major (build/CSS) | **Very High** | **Frontend CI FAIL**, E2E FAIL | **ACCEPT AFTER MIGRATION** (dedicated migration: CSS-first `@import "tailwindcss"`, PostCSS plugin, design tokens, dark mode, full visual QA) |
| #22 | `lucide-react` | `0.468.0` | `1.94.0` | Major (runtime) | High | **Frontend CI FAIL**, E2E FAIL | **ACCEPT AFTER MIGRATION** (audit removed/renamed icon exports; fix imports in dedicated PR) |

## Recommended Controlled Upgrade Sequence
1. **Merge CI recovery PR first** (fixes `map-webgl.spec.ts`, Alembic single-head assertion, Dependabot `docker-compose`, README license contradiction). Confirm `master` CI is green.
2. **GitHub Actions majors** (individually): #5 (`setup-python@v7`), #7 (`setup-node@v7`), #6 (`codeql-action@v4`).
3. **Low-risk dev tools** (individually): #11 (`types-passlib`), #9 (`pytest-cov`), #12 (`mypy`).
4. **Frontend minor/patch group**: #13 (already green on all 7 checks; rebase & re-verify AuthKit config tests).
5. **Split PR #8** into Python dev tools (`black`, `ruff`, `pytest*`) vs. runtime (`fastapi`, `starlette`, `uvicorn`, `pydantic`, `sqlalchemy`, `alembic`, `asyncpg`, `celery`).
6. **Dedicated migrations (one branch/PR each):**
   - #10 (`redis` 5→8) with full live Redis 7.4 integration verification.
   - #15 (`eslint-config-next` 15→16) paired cleanly with ESLint config.
   - #22 (`lucide-react` 0→1) with full icon import audit.
   - #21 (`tailwindcss` 3→4) paired with #17 (`tailwind-merge` 2→3) and visual QA.
7. **Keep deferred:** #14 (`maplibre-gl` 6.x — already patched at `5.24.2`), #16 (`@types/node` 26 — keep on Node 22 target), #18 (`typescript` 7), #19 (`eslint` 10), #20 (`framer-motion` 15 until verified).

## Separate Container-Build Gap Identified
`docker-compose.yml` references `./backend/Dockerfile` and `./frontend/Dockerfile`, **neither of which exists in the repository**. Creating real Dockerfiles is tracked separately and intentionally excluded from this governance task. Dependabot has been updated to `docker-compose` at `/`.
