# HackTrack Stabilization — Baseline Report

Date: 2026-12-23
Programme: Project Freeze, Complete Engineering Audit, Defect Remediation, Release Candidate

## Git & Repository State

- Repository: `C:/Users/ASUS/Desktop/01_STUDY_AND_DEVELOPMENT/STUDY/DEVELOPMENT/PROJECTS/HackTrack`
- Branch: `master`
- HEAD: `ffe0febf84c8b458776598238c6cb10f36b782e6`
- Staged changes: None
- Working tree: Substantial pre-existing modified tracked files and untracked files (all preserved; no `git reset`, `git clean`, `git stash`, commit, push, or deploy performed).

## Runtime Environment

- Python: `3.12.10` (pytest runtime observed Python 3.13 site-packages on PATH)
- Node.js: `v26.2.0`
- npm: `12.0.2`
- Docker CLI: `29.8.0` (Docker Desktop Linux engine daemon **not running** during audit)
- Listening ports checked (`5432`, `55432`, `56379`, `6379`, `3000`, `8000`): None active

## Database Migration Baseline

- `alembic heads`: `008_add_user_identities (head)` (single linear head, exit code `0`)
- Revisions present: `001_initial_schema` through `008_add_user_identities`

## Initial Check Results (Before Edits)

### Frontend
- `npx tsc --noEmit`: **FAIL** (exit code `2`) — errors in:
  - `src/app/(app)/map/page.tsx` (`EventApiRecord[]` vs `MapEventItem[]`, missing `Link`/`ChevronDown`/`Check`/`Plus`, leftover undefined mock Pune heatmap state)
  - `src/components/map/EventMap.tsx` (invalid `react-map-gl` v6 props & lowercase `<source>`/`<layer>`, wrong `maplibre-gl/dist/maplibre.css` path, wrong `react-map-gl` import entrypoint requiring `mapbox-gl`)
  - `src/hooks/useMapEvents.ts` (non-optional `delete`, nullable viewport bounds, `difficulty` type mismatch, render-time `setFilters` bug)
  - `src/app/api/backend/[...path]/route.ts` (`session` property missing on `withAuth()`, undefined `backendUrl`, invalid `"use server"` directive)
- `npm run lint`: **FAIL** (exit code `1`) — `171 problems (8 errors, 163 warnings)`
- `npm run test:authkit-config`: **PASS** (`7/7` passed, `0` failed)

### Backend
- `python -m compileall -q app`: **PASS** (exit code `0`)
- `pytest --collect-only -q`: `231` tests collected (`174` unit/non-integration, `57` PostgreSQL/Redis integration)
- `pytest --ignore-glob="*postgres*" --ignore-glob="*redis*" -q`: **PASS** (`174 passed`, `3 warnings`, `18.09s`)
- `ruff check app tests`: **FAIL** (exit code `1`) — `135` lint findings (including `1` `F821` undefined name, `5` `F811` shadowed test definitions, `1` `B023` loop-variable closure)
