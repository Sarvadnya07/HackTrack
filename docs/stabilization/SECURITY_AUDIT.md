# HackTrack Stabilization — Security Audit

Date: 2026-12-23

## Controls Verified in Source

### Authentication & Session Security
- Legacy JWT session cookies: `HttpOnly=True`, `SameSite="lax"`, `Secure=settings.is_production`, explicit expiry (`max_age`).
- Password hashing: `bcrypt` with explicit 72-byte UTF-8 boundary check; `SecretStr` prevents value echoing on validation errors.
- Token revocation: Shared Redis-backed `auth_state` (`AUTH_STATE_BACKEND="redis"` default); fails closed (`503` + `Retry-After: 5`) if Redis is missing or unreachable.
- `WORKOS_AUTH_MODE` defaults safely to `"legacy"`. WorkOS verification rejects bearer tokens when WorkOS is disabled.

### CSRF & Origin Protection
- Backend `CSRFMiddleware` enforces explicit `Origin` in `settings.ALLOWED_ORIGINS` and constant-time (`hmac.compare_digest`) double-submit validation on unsafe methods for auth writes and cookie-authenticated requests.
- Frontend BFF (`frontend/src/app/api/backend/[...path]/route.ts`) fixed to validate `Origin` (rejecting missing/null/untrusted origins) and compare `X-CSRF-Token` against the specific `hacktrack_csrf` cookie value instead of the raw cookie header string.

### Authorization / RBAC
- Backend roles (`user`, `admin`, `super_admin`) are enforced deny-by-default via `get_current_active_user`, `require_roles`, and `require_permission`.
- Active account check performed against PostgreSQL on every protected request.
- Self-service registration hardcodes `role="user"`.

### Logging & Error Handling
- `backend/app/logging_config.py` uses structured JSON logging with `request_id` contextvar; `log_dependency_failure` logs only `operation`, `dependency`, `exception_class`, `route`, `method`, and `outcome` (no secrets, tokens, cookies, or SQL payloads).
- `Settings.__init__` masks Pydantic validation errors so raw env values are never logged.
- `events.py`, `admin.py`, `users.py`, `recommendations.py`, and `auth.py` return redacted `503` responses with `Retry-After: 5` on dependency outages.
- `Cache-Control: no-store` is set on auth, profile, saved-events, recommendations, readiness, and BFF responses.

### Production Configuration Guards
- `backend/app/config.py` rejects in `staging`/`production`:
  - missing or weak/placeholder `SECRET_KEY`
  - non-HTTPS `ALLOWED_ORIGINS` or wildcard `*`
  - `DEBUG=True`
  - `AUTH_STATE_BACKEND="memory"`
  - loopback DB/Redis hosts or unauthenticated non-TLS Redis URLs
  - incomplete or non-HTTPS `WORKOS_ISSUER` when WorkOS is enabled

## Findings & Residual Risks

1. **RESOLVED — `maplibre-gl` `<5.24.1` (`GHSA-jrc7-96c5-q579`)**
   - Before: `maplibre-gl@3.6.2`, `react-map-gl@7.1.7`.
   - After: exact-pinned `maplibre-gl@5.24.2`, `react-map-gl@8.1.3`.
   - `npm audit --omit=dev --audit-level=high`: **`found 0 vulnerabilities`**.
   - Attribution hardened: replaced `dangerouslySetInnerHTML` in `map/page.tsx` with safe React JSX links.
2. **RESOLVED — BFF Origin allowlist hardening**
   - Removed self-referential incoming `request.url` origin from `getTrustedOrigins()`. Now uses only explicitly configured `APP_URL`, `NEXT_PUBLIC_APP_URL`, `ALLOWED_ORIGINS` (HTTPS in production), plus dev localhost in non-production.
3. **RESOLVED — Python dependency audits (`pip-audit`)**
   - `pip-audit -r requirements/base.txt`: **`No known vulnerabilities found`** (`exit 0`).
   - `requirements/dev.txt`: pinned `anyio==4.14.2` (fixes `PYSEC-2026-4025`, `PYSEC-2026-4024`), `pytest==9.0.3` (fixes `PYSEC-2026-1845` / `CVE-2025-71176`), and `black==26.10.1` (fixes `PYSEC-2026-2121`, `PYSEC-2026-2120`, `CVE-2026-114134`).
4. **RESOLVED — Full `npm audit` (production + development): `found 0 vulnerabilities`**
   - Root cause of earlier E404 discrepancy: `C:\Users\ASUS\.npmrc` sets `prefer-offline=true`, causing npm 12.0.2 to return stale cached packuments (`cross-spawn` capped at `7.0.6`, `minimatch` capped at `11.0.9`). Direct HTTPS query to `https://registry.npmjs.org/` and `npm update --prefer-offline=false --min-release-age=0` resolved the published patched versions without altering global `.npmrc` or clearing the cache.
   - `cross-spawn`: `7.0.6` → **`7.1.2`** (under `eslint@9.39.4`, fixes `GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f`).
   - `minimatch`: `11.0.5` → `11.0.9` → **`11.0.22`** (under `@typescript-eslint/typescript-estree@8.75.0`, fixes `GHSA-cf2h-pxjq-68xw`, `GHSA-c859-jr93-m5j4`, `GHSA-hqmv-qgp3-jx75`, `GHSA-3924-r96c-gp9w`). `eslint@9.39.4` plugins remain cleanly on unaffected `minimatch@3.1.5`.
5. **Unverified live infrastructure**: `58` live PostgreSQL/Redis integration tests and `6` Playwright E2E specs could not run because Docker Desktop Linux engine is offline.
6. **WorkOS dual-mode CSRF**: Incomplete WorkOS CSRF work remains deferred; `WORKOS_AUTH_MODE=legacy` remains the active safe baseline.
