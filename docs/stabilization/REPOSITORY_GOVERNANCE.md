# HackTrack — Repository Governance & Release Engineering

Date: 2026-12-23
Branch: `chore/repository-governance-ci` (PR targeting `master`)
Base commit: `eb272ec5d960c17ddd8373825d0345a6e6b24cc7`

## 1. Repository Hygiene
- **Tracked empty `.env` removed from Git index** (`git rm --cached -- .env`); local file preserved and ignored by `.gitignore:18:.env`.
- **Empty `.github` placeholder file replaced** with real `.github/workflows/` directory.
- **Full-history secret scan (`gitleaks detect` across 26 commits, 15.44 MB):**
  - `1` finding: `generic-api-key` in `frontend/src/components/PortalLayout.tsx:68` (commit `16a66cf3`) — **triaged false positive** (hardcoded demo UI string `syncToken` for the Chrome Extension settings modal, not an active secret). No history rewrite required.

## 2. Automated CI/CD Workflows
- `.github/workflows/ci.yml`:
  - **Backend CI** (Python `3.12`, PostgreSQL `16-alpine`, Redis `7-alpine`, `compileall`, Ruff critical checks, `alembic heads`, full `pytest` 232 tests, `pip-audit` base & dev).
  - **Frontend CI** (Node `22`, `npm ci`, `tsc --noEmit`, `npm run lint`, `node --test unit-tests/*.test.mjs`, `npm audit --omit=dev --audit-level=high`, full `npm audit`, `npm run build`).
  - **Full-Stack E2E CI** (Python `3.12` + Node `22` + Playwright Chromium, PostgreSQL `16`, Redis `7`, migrations + seed, FastAPI with 1-minute TTL, ephemeral masked synthetic admin bootstrap, all 33 Playwright tests incl. `map-webgl.spec.ts`).
- `.github/workflows/codeql.yml`: CodeQL analysis for `javascript-typescript` and `python`.
- `.github/workflows/dependency-review.yml`: PR Dependency Review (`fail-on-severity: high`).
- `.github/dependabot.yml`: Weekly grouped updates for `npm` (`/frontend`), `pip` (`/requirements`), `github-actions`, and `docker-compose` (`/`). *(Note: `backend/Dockerfile` and `frontend/Dockerfile` referenced by `docker-compose.yml` do not currently exist in the repo and are tracked as a separate container-build gap.)*
- Merged action updates preserved: `actions/upload-artifact@v7` (PR #3) and `actions/dependency-review-action@v5` (PR #4).
- Explicit Alembic single-head assertion: `ci.yml` uses `alembic.script.ScriptDirectory` to fail on `len(heads) != 1`.
- Dependency triage matrix: [DEPENDENCY_UPDATE_TRIAGE.md](./DEPENDENCY_UPDATE_TRIAGE.md).
- `SECURITY.md`: Vulnerability reporting policy directing researchers to GitHub Private Vulnerability Reporting.

## 3. GitHub Security Settings
- `secret_scanning`: **enabled**
- `secret_scanning_push_protection`: **enabled**
- `dependabot_security_updates`: **enabled** (turned on during this governance task)
- **Branch protection on `master`:** Applied **only after** required CI checks succeed on this PR (solo-maintainer ruleset: require PR, require Backend CI / Frontend CI / Full-Stack E2E CI status checks, block force pushes, block deletion, 0 mandatory human approvals so maintainer can merge reviewed PRs).

## 4. License Decision Pending (Maintainer Approval Required)
The repository's `LICENSE` file is currently empty (`NOASSERTION`). No license has been selected automatically. Options for owner decision:
- **MIT:** Permissive; allows commercial use, modification, and closed-source redistribution with attribution.
- **Apache-2.0:** Permissive with explicit patent grant and requirement to state changes.
- **GPL-3.0:** Strong copyleft; derivative works distributed to users must also be licensed under GPL-3.0.

## 5. Reconciliation of Historical Playwright Test Count
Earlier summary reported `31 passed, 2 skipped` (`auth.spec.ts` admin bootstrap & 60s expiry env-gated). In the subsequent final acceptance run (before pushing `eb272ec`), both optional tests were executed with an isolated synthetic admin (`python -m app.cli bootstrap-admin`) and `ACCESS_TOKEN_EXPIRE_MINUTES=1`:
- `allows an explicitly bootstrapped administrator to open the console`: **PASS (`3.0s`)**
- `expires the browser session`: **PASS (`1.1m`)**
- Reconciled unique total: **`33/33` PASSED (`0` failed, `0` skipped)**.
