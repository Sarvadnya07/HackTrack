# HackTrack — Dependency Update Triage & Post-Merge Audit

Date: 2026-12-23
Repository: `Sarvadnya07/HackTrack`
Verified `master` commit: `c629e6a1424a59503933de4ead68d352d7d047ca` (CI: ALL 5 checks green — Backend CI, Frontend CI, Full-Stack E2E CI, CodeQL JS/TS, CodeQL Python)

> **Important:** The original 18-PR pre-merge triage has been superseded. Many Dependabot PRs were merged on `2026-12-23`. This document reflects the **actual live GitHub state** and highlights compatibility fixes required.

## 1. Merged PRs Audit (Actual GitHub State)

| PR | Package(s) | Merged Commit | Merged At (UTC) | Post-Merge Assessment |
|---|---|---|---|---|
| #2 | Governance & CI workflows | `80e4eb6` | `2026-12-23T06:45:57Z` | PASS — established CI, CodeQL, Dependency Review, Dependabot, `SECURITY.md` |
| #3 | `actions/upload-artifact` 4 → 7 | `9a30ae5` | `2026-12-23T06:48:17Z` | PASS — retained and operational |
| #4 | `actions/dependency-review-action` 4 → 5 | `e0d32c2` | `2026-12-23T06:48:37Z` | PASS — retained and operational |
| #5 | `actions/setup-python` 5 → 7 | `e618214` | `2026-12-23T07:27:26Z` | PASS — Backend & E2E CI green on `c629e6a` |
| #6 | `github/codeql-action` 3 → 4 | `155276f` | `2026-12-23T07:27:45Z` | PASS — CodeQL Python & JS/TS green on `c629e6a` |
| #7 | `actions/setup-node` 4 → 7 | `4e98935` | `2026-12-23T07:28:02Z` | PASS — Frontend & E2E CI green on `c629e6a` |
| #8 | `python-minor-patch` group (18 pkgs incl. `fastapi` 0.168.3, `starlette` 1.11.2, `uvicorn` 0.58.0, `sqlalchemy` 2.1.10, `asyncpg` 0.32.0, `alembic` 1.20.1, `pydantic` 2.14.4, `passlib` 1.9.6, `celery` 5.7.0, `pytest` 9.2.0, `ruff` 0.17.8, `black` 26.12.0) | `8e3bd8e` | `2026-12-23T07:23:01Z` | PASS — Backend CI (all 232 tests, Alembic single-head, `pip-audit`) green on `c629e6a` |
| #10 | `redis` (Python) 5.2.1 → 8.2.1 | `0fe9d33` | `2026-12-23T07:32:35Z` | PASS — live Redis 7 CI tests green; monitor connection-pool & Lua behavior |
| #12 | `mypy` 1.13.0 → 2.5.0 | `4534db7` | `2026-12-23T07:32:16Z` | PASS — dev-only; `pip-audit` green |
| #13 | `frontend-minor-patch` group (18 pkgs) | `937173a` | `2026-12-23T07:22:39Z` | PASS — Frontend & E2E CI green |
| #16 | `@types/node` 22.19.19 → 26.6.12 | `250bdf3` | `2026-12-23T07:31:40Z` | **PARTIAL / WATCH** — CI runtime is Node `22`, creating a type/runtime skew (`26` vs `22`). Avoid using Node 26-only APIs or pin `@types/node` back to `22.x` if desired |
| #17 | `tailwind-merge` 2.6.1 → 3.7.3 | `eccb2dc` | `2026-12-23T07:31:57Z` | **INCOMPATIBLE WITH TAILWIND v3** — `tailwind-merge` v3 targets Tailwind CSS v4. **Reverted to exact-pinned `2.6.1` in `fix/post-merge-dependency-integrity`** with unit regression tests |
| #20 | `framer-motion` 12.40.0 → 15.0.3 | `c629e6a` | `2026-12-23T07:32:55Z` | PASS — used only in `PortalLayout.tsx` (`motion`, `AnimatePresence`); build & E2E green |
| #23 | CI recovery (`map-webgl.spec.ts`, Alembic check, `docker-compose`, README license) | `d858b25` | `2026-12-23T07:11:33Z` | PASS — restored green CI baseline |
| #24 | `redis` Docker image 7-alpine → 8-alpine (`docker-compose*.yml`) | `2a209eb` | `2026-12-23T07:18:15Z` | **WATCH (Image Skew)** — local Compose uses `redis:8-alpine` while `ci.yml` still uses `redis:7-alpine` |
| #25 | `postgres` Docker image 16-alpine → 19-alpine (`docker-compose*.yml`) | `4ddaabd` | `2026-12-23T07:17:52Z` | **WATCH (Image Skew)** — local Compose uses `postgres:19-alpine` while `ci.yml` still uses `postgres:16-alpine` |
| #26 | `actions/checkout` 4 → 7 | `7c495c8` | `2026-12-23T07:19:21Z` | PASS — all CI workflows green on `c629e6a` |

## 2. Remaining Open Dependabot PRs (8 Open)

| PR | Package(s) | Current → Proposed | Type | Recommended Action |
|---|---|---|---|---|
| #9 | `pytest-cov` | `6.0.0` → `7.1.0` | Major (dev) | **ACCEPT AFTER CI** (dev-only) |
| #11 | `types-passlib` | `1.7.7.20240819` → `1.7.7.20260211` | Patch (dev stubs) | **ACCEPT AFTER CI** (dev-only) |
| #14 | `maplibre-gl` | `5.24.2` → `6.23.0` | Major (runtime) | **REJECT WITH EVIDENCE / DEFER** (`5.24.2` already fixes `GHSA-jrc7-96c5-q579`; v6 breaks `react-map-gl@8.1.3` / CSS / types) |
| #15 | `eslint-config-next` | `15.5.18` → `16.5.3` | Major (dev) | **ACCEPT AFTER MIGRATION** (align ESLint flat config with Next.js 16) |
| #18 | `typescript` | `5.9.3` → `7.1.2` | Major (dev) | **DEFER** (wait for Next.js 16 & `@typescript-eslint` support) |
| #19 | `eslint` | `9.39.4` → `10.17.0` | Major (dev) | **DEFER** (pair with `eslint-config-next` v16 & plugin compatibility) |
| #21 | `tailwindcss` | `3.4.19` → `4.3.5` | Major (CSS/build) | **ACCEPT AFTER MIGRATION** (dedicated Tailwind v4 migration paired with `tailwind-merge` v3 + full visual QA) |
| #22 | `lucide-react` | `0.468.0` → `1.94.0` | Major (runtime) | **ACCEPT AFTER MIGRATION** (audit renamed/removed icon imports in dedicated PR) |

## 3. Controlled Next Steps
1. Merge `fix/post-merge-dependency-integrity` (restores `tailwind-merge@2.6.1`, adds conflict-resolution unit tests, updates this audit).
2. Decide on aligning `ci.yml` service images (`postgres:16` / `redis:7`) with `docker-compose*.yml` (`postgres:19` / `redis:8`) — or pinning Compose back to match CI/production target.
3. Merge low-risk open dev PRs individually: `#11`, `#9`.
4. Plan dedicated migration PRs for `#15` (`eslint-config-next` 16), `#22` (`lucide-react` 1), and `#21` (`tailwindcss` 4 + `tailwind-merge` 3 together).
5. Keep deferred: `#14` (`maplibre-gl` 6), `#18` (`typescript` 7), `#19` (`eslint` 10).
6. Master branch protection is now **enabled** (requires PR + all 6 exact status checks, strict up-to-date, blocks force push & deletion, `enforce_admins: true`, `0` required human approvals for solo maintainer). *Limitation: zero required approvals enforces PR + automated CI gates but does not provide independent human code review.*
