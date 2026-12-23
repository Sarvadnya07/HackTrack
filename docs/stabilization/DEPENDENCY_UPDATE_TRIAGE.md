# HackTrack — Dependency Update Triage & Post-PR-27 Reconciliation

- **Verification timestamp (UTC):** `2026-12-23T08:17:50Z`
- **Repository:** [`Sarvadnya07/HackTrack`](https://github.com/Sarvadnya07/HackTrack)
- **Verified `master` SHA:** `0101b1835df4fa5b3c7f2238ab3f619d395a1832` (merge of PR #27)
- **Required CI status checks on `master` (6 exact contexts, `strict: true`):**
  1. `Backend CI`
  2. `Frontend CI`
  3. `Full-Stack E2E CI`
  4. `CodeQL (javascript-typescript)`
  5. `CodeQL (python)`
  6. `Dependency Review`
- **PR #27 status:** **MERGED** at `2026-12-23T08:04:14Z` (`0101b1835df4fa5b3c7f2238ab3f619d395a1832`) — restored exact-pinned `tailwind-merge@2.6.1` alongside `tailwindcss@3.4.19` and added `frontend/unit-tests/tailwind-merge-compat.test.mjs`. All 6 required checks passed.
- **Currently open Dependabot PRs:** **6** (`#14`, `#15`, `#18`, `#19`, `#21`, `#22`). All 6 currently fail the main CI workflow.

---

## 1. Merged PR Inventory (Verified via GitHub)

| PR | Summary / Package(s) | Merge Commit | Merged At (UTC) | Post-Merge Assessment |
|---|---|---|---|---|
| [#2](https://github.com/Sarvadnya07/HackTrack/pull/2) | Governance & CI workflows | `80e4eb6` | `2026-12-23T06:45:57Z` | Established CI, CodeQL, Dependency Review, Dependabot, `SECURITY.md` |
| [#3](https://github.com/Sarvadnya07/HackTrack/pull/3) | `actions/upload-artifact` 4 → 7 | `9a30ae5` | `2026-12-23T06:48:17Z` | Active and operational |
| [#4](https://github.com/Sarvadnya07/HackTrack/pull/4) | `actions/dependency-review-action` 4 → 5 | `e0d32c2` | `2026-12-23T06:48:37Z` | Active and operational |
| [#5](https://github.com/Sarvadnya07/HackTrack/pull/5) | `actions/setup-python` 5 → 7 | `e618214` | `2026-12-23T07:27:26Z` | Active and passing |
| [#6](https://github.com/Sarvadnya07/HackTrack/pull/6) | `github/codeql-action` 3 → 4 | `155276f` | `2026-12-23T07:27:45Z` | Active and passing |
| [#7](https://github.com/Sarvadnya07/HackTrack/pull/7) | `actions/setup-node` 4 → 7 | `4e98935` | `2026-12-23T07:28:02Z` | Active and passing |
| [#8](https://github.com/Sarvadnya07/HackTrack/pull/8) | `python-minor-patch` group (18 pkgs) | `8e3bd8e` | `2026-12-23T07:23:01Z` | Backend CI passing (232 tests, Alembic single-head, `pip-audit`) |
| [#9](https://github.com/Sarvadnya07/HackTrack/pull/9) | `pytest-cov` 6.0.0 → 7.1.0 | `74a0f48` | `2026-12-23T07:59:20Z` | Dev-only; merged cleanly |
| [#10](https://github.com/Sarvadnya07/HackTrack/pull/10) | `redis` (Python) 5.2.1 → 8.2.1 | `0fe9d33` | `2026-12-23T07:32:35Z` | Passing against Redis 7 CI service |
| [#11](https://github.com/Sarvadnya07/HackTrack/pull/11) | `types-passlib` 1.7.7.20240819 → 1.7.7.20260211 | `bf00b1a` | `2026-12-23T07:43:07Z` | Dev-only type stubs; merged cleanly |
| [#12](https://github.com/Sarvadnya07/HackTrack/pull/12) | `mypy` 1.13.0 → 2.5.0 | `4534db7` | `2026-12-23T07:32:16Z` | Dev-only; merged cleanly |
| [#13](https://github.com/Sarvadnya07/HackTrack/pull/13) | `frontend-minor-patch` group (18 pkgs) | `937173a` | `2026-12-23T07:22:39Z` | Frontend & E2E CI passing |
| [#16](https://github.com/Sarvadnya07/HackTrack/pull/16) | `@types/node` 22.19.19 → 26.6.12 | `250bdf3` | `2026-12-23T07:31:40Z` | **WATCH (type/runtime skew):** CI runtime is Node `22`; avoid Node 26-only APIs or align `@types/node` back to `22.x` |
| [#17](https://github.com/Sarvadnya07/HackTrack/pull/17) | `tailwind-merge` 2.6.1 → 3.7.3 | `eccb2dc` | `2026-12-23T07:31:57Z` | **SUPERSEDED by PR #27:** `tailwind-merge` v3 targets Tailwind CSS v4; reverted to `2.6.1` |
| [#20](https://github.com/Sarvadnya07/HackTrack/pull/20) | `framer-motion` 12.40.0 → 15.0.3 | `c629e6a` | `2026-12-23T07:32:55Z` | Used only in `PortalLayout.tsx` (`motion`, `AnimatePresence`); build & E2E passing |
| [#23](https://github.com/Sarvadnya07/HackTrack/pull/23) | CI recovery (`map-webgl.spec.ts`, Alembic assertion, `docker-compose`, README license) | `d858b25` | `2026-12-23T07:11:33Z` | Restored green CI baseline |
| [#24](https://github.com/Sarvadnya07/HackTrack/pull/24) | `redis` Docker image 7-alpine → 8-alpine (`docker-compose*.yml`) | `2a209eb` | `2026-12-23T07:18:15Z` | **WATCH (image skew):** Compose uses `redis:8-alpine`; CI still uses `redis:7-alpine` |
| [#25](https://github.com/Sarvadnya07/HackTrack/pull/25) | `postgres` Docker image 16-alpine → 19-alpine (`docker-compose*.yml`) | `4ddaabd` | `2026-12-23T07:17:52Z` | **WATCH (image skew):** Compose uses `postgres:19-alpine`; CI still uses `postgres:16-alpine` |
| [#26](https://github.com/Sarvadnya07/HackTrack/pull/26) | `actions/checkout` 4 → 7 | `7c495c8` | `2026-12-23T07:19:21Z` | Active and passing |
| [#27](https://github.com/Sarvadnya07/HackTrack/pull/27) | Restore `tailwind-merge@2.6.1` + compat tests + triage refresh | `0101b18` | `2026-12-23T08:04:14Z` | Active; all 6 required checks passed |

---

## 2. Currently Open Dependabot PRs (6 Open — All Failing Main CI)

All six open PRs currently pass `CodeQL` and `Dependency Review`, but fail the main CI workflow on base `0101b18`:

| PR | Package | Current → Proposed | Head SHA | CI Run | Verified Failure Evidence | Recommended Action |
|---|---|---|---|---|---|---|
| [#14](https://github.com/Sarvadnya07/HackTrack/pull/14) | `maplibre-gl` | `5.24.2` → `6.23.0` | `8730856` | [`51282778615`](https://github.com/Sarvadnya07/HackTrack/actions/runs/51282778615) | `Full-Stack E2E CI`: `[browser] Error: Worker failed to load. Check that the worker URL is correct.` (and `map-security-regression.test.mjs` pins `5.24.2`, which already fixes `GHSA-jrc7-96c5-q579`). | **DEFER / REJECT WITH EVIDENCE** (investigate v6 worker URL & `react-map-gl` compatibility separately; do not weaken regression test) |
| [#15](https://github.com/Sarvadnya07/HackTrack/pull/15) | `eslint-config-next` | `15.5.18` → `16.5.3` | `5af8642` | [`51282833120`](https://github.com/Sarvadnya07/HackTrack/actions/runs/51282833120) | `Frontend CI` (`ESLint check`): `TypeError: Converting circular structure to JSON`. | **ACCEPT AFTER MIGRATION** (update ESLint flat config for Next.js 16 in a dedicated PR) |
| [#18](https://github.com/Sarvadnya07/HackTrack/pull/18) | `typescript` | `5.9.3` → `7.1.2` | `10eaaf9` | [`51282841853`](https://github.com/Sarvadnya07/HackTrack/actions/runs/51282841853) | `Frontend CI` (`ESLint check`): `Error: Failed to load plugin '@typescript-eslint' declared in ' » eslint-config-next/typescript': typescript-eslint does not support TS 7.0.` | **DEFER** (blocked upstream until `@typescript-eslint` and `eslint-config-next` support TS 7) |
| [#19](https://github.com/Sarvadnya07/HackTrack/pull/19) | `eslint` | `9.39.4` → `10.17.0` | `5abe58b` | [`51282806948`](https://github.com/Sarvadnya07/HackTrack/actions/runs/51282806948) | `Frontend CI` & `Full-Stack E2E CI`: `npm ci` fails with `ERESOLVE could not resolve` (`eslint-config-next@15.5.18` requires ESLint `<= 9`). | **DEFER** (pair with Next.js 16 ESLint config migration; do not use `--legacy-peer-deps`) |
| [#21](https://github.com/Sarvadnya07/HackTrack/pull/21) | `tailwindcss` | `3.4.19` → `4.3.5` | `fb5cdf1` | [`51282802512`](https://github.com/Sarvadnya07/HackTrack/actions/runs/51282802512) | `Full-Stack E2E CI`: `Error: It looks like you're trying to use 'tailwindcss' directly as a PostCSS plugin. The PostCSS plugin has moved to a separate package, so to continue using Tailwind CSS with PostCSS you'll need to install '@tailwindcss/postcss' and update your PostCSS configuration.` | **ACCEPT AFTER MIGRATION** (dedicated PR: `@tailwindcss/postcss`, CSS-first config, pair with `tailwind-merge` v3, full visual QA) |
| [#22](https://github.com/Sarvadnya07/HackTrack/pull/22) | `lucide-react` | `0.468.0` → `1.94.0` | `ed93d55` | [`51282806040`](https://github.com/Sarvadnya07/HackTrack/actions/runs/51282806040) | `Frontend CI` (`TypeScript type check`) & `Full-Stack E2E CI`: `Chrome` and `Github` are no longer exported — `src/app/(app)/extension/page.tsx(4,18)`, `src/app/(marketing)/join/page.tsx(4,25)` & `(4,33)`, `src/components/PortalLayout.tsx(23,3)`, `src/components/shared/PlatformNavigator.tsx(23,3)`. | **ACCEPT AFTER MIGRATION** (audit and replace removed icon exports with verified equivalents in a dedicated PR) |

*None of these 6 open PRs are merge-ready while required CI checks are failing.*

---

## 3. Controlled Next-Step Plan

### Safe, low-risk updates
- None currently open (previous safe updates `#9`, `#11`, `#12`, `#13` are already merged).

### Coordinated toolchain migrations (separate PRs)
1. **PR #15 (`eslint-config-next` 16):** Fix ESLint flat config compatibility with Next.js 16 first; reassess PR #19 (`eslint` 10) afterward.
2. **PR #22 (`lucide-react` 1):** Replace removed `Chrome` and `Github` imports with verified supported icons and check rendered UI.

### Major UI / build-system migrations (separate PR)
3. **PR #21 (`tailwindcss` 4):** Migrate PostCSS to `@tailwindcss/postcss`, update CSS entry points/theme tokens, pair deliberately with `tailwind-merge` v3, and perform full visual QA.

### Deferred / currently incompatible
- **PR #14 (`maplibre-gl` 6):** Defer; `5.24.2` already resolves `GHSA-jrc7-96c5-q579`.
- **PR #18 (`typescript` 7):** Blocked upstream by `@typescript-eslint` (`does not support TS 7.0`).
- **PR #19 (`eslint` 10):** Blocked until `eslint-config-next` supports ESLint 10.

### Separate Unresolved Infrastructure & Governance Items
- **Docker image skew:** `docker-compose.yml` and `docker-compose.test.yml` use `postgres:19-alpine` / `redis:8-alpine`, while `.github/workflows/ci.yml` uses `postgres:16-alpine` / `redis:7-alpine`. Align in a separate infrastructure PR.
- **Missing Dockerfiles:** `backend/Dockerfile` and `frontend/Dockerfile` referenced by `docker-compose.yml` do not exist.
- **Node type/runtime skew:** `@types/node` is `26.6.12` (PR #16) while CI runtime is Node `22`.
- **License pending:** `LICENSE` remains empty (`0` bytes / `NOASSERTION`); maintainer decision required (MIT, Apache-2.0, or GPL-3.0).
- **Solo-maintainer branch protection note:** `master` requires PR + all 6 exact checks (`strict: true`, `enforce_admins: true`, force-push & deletion blocked) with `0` mandatory human approvals (enforces CI, not independent human review).
