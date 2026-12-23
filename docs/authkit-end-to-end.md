# WorkOS AuthKit end-to-end sign-in and account integration

This document describes the completed WorkOS authentication lifecycle. Legacy
email/password authentication remains supported and unchanged.

## Flow

1. `/sign-in` or `/sign-up` starts a WorkOS AuthKit authorization redirect. A
   safe same-origin `returnTo` path can be supplied; invalid external values
   are ignored.
2. WorkOS redirects to `/callback`. The AuthKit SDK validates the callback,
   exchanges the code with PKCE, and stores the encrypted AuthKit session
   cookie on the Next.js server.
3. `/callback` redirects to the server-side completion route
   `/auth/workos/complete`.
4. `/auth/workos/complete` reads the verified AuthKit session with `withAuth()`,
   then calls FastAPI server-to-server with the WorkOS access token as a Bearer
   credential:
   - `POST /auth/workos/resolve` verifies the token, resolves an existing
     `user_identities` mapping, or safely provisions a new local HackTrack user.
   - `POST /auth/workos/link/complete` completes explicit account linking when
     a short-lived linking intent cookie is present.
5. On success the user is redirected to `/profile` or the validated original
   destination. New WorkOS users get a `user` role and see an onboarding
   confirmation on `/profile`.

## Token verification

FastAPI verifies WorkOS access tokens independently against trusted JWKS:

- Signature algorithm allowlist and `kid` lookup with one JWKS refresh for key
  rotation.
- `iss`, `exp`, `iat`, `nbf`, subject presence, and `client_id` binding.
- AuthKit access tokens bind to the application through the `client_id` claim
  and do not include `aud` by default. If `aud` is present it must also include
  the configured client ID.
- JWKS, issuer, or client configuration failures fail closed.

## Trusted profile attributes

Email, verification state, and name come from either:

- The WorkOS User Management API when `WORKOS_MANAGEMENT_API_KEY` is set on the
  backend only, or
- Profile claims inside a cryptographically verified access token.

New account provisioning requires a present, verified email. If no trustworthy
email is available, the user sees an onboarding requirement. The backend never
invents a placeholder email address or trusts browser-submitted identity data.

## Explicit account linking

Matching email addresses never auto-link accounts.

1. The user signs in with their existing HackTrack email and password.
2. From `/profile`, the user chooses **Link WorkOS account**.
3. FastAPI requires a valid legacy session whose issue time is within
   `WORKOS_LINK_REAUTH_MAX_AGE_SECONDS` (recent reauthentication).
4. A short-lived, single-use linking intent is persisted in PostgreSQL
   (`workos_linking_intents`) as a SHA-256 hash bound to the local user ID.
5. The user completes WorkOS authentication. `POST /auth/workos/link/complete`
   verifies the WorkOS token, locks and consumes the intent atomically, checks
   uniqueness of both the WorkOS subject and local account mapping, and creates
   the `user_identities` row.
6. Existing user ID, profile, saved events, and RBAC role are preserved.

Expired, replayed, cross-user, already-linked, and inactive-account cases are
rejected.

## Passwordless account model

`users.hashed_password` is nullable (Alembic revision `009_workos_auth_integration`).
Password login rejects accounts without a password hash. Legacy hashes are
preserved unchanged; no default password is ever assigned.

## Backend authentication modes

Set backend `WORKOS_AUTH_MODE` consistently with frontend `WORKOS_AUTH_ENABLED`:

- `legacy`: only the legacy cookie session is accepted.
- `parallel`: WorkOS Bearer token or legacy cookie; a supplied invalid Bearer
  token is rejected and never falls back to the cookie.
- `workos`: only verified WorkOS Bearer tokens are accepted.

The unified dependency is used by `get_current_active_user`, so profile, saved
events, recommendations, admin, events save, and optional chat authentication
all use the same authorization path. Local HackTrack roles remain authoritative.

## Session restoration and logout

- `authApi.session()` calls the same-origin BFF `/api/backend/auth/session`, so
  both WorkOS and legacy sessions hydrate `useAppStore`.
- The BFF reads the server-side AuthKit session and forwards the access token
  only server-to-server. No WorkOS access or refresh token is stored in browser
  storage or Zustand.
- Logout revokes and clears the legacy cookie session, clears local Zustand and
  React Query data, and terminates the WorkOS AuthKit session with the SDK.
  WorkOS access tokens remain valid until their `exp`; immediate token
  revocation is not claimed.

## Environment variables

Frontend (server-only unless marked public):

- `WORKOS_AUTH_ENABLED` (default `false`)
- `WORKOS_CLIENT_ID`
- `WORKOS_COOKIE_PASSWORD` (at least 32 characters)
- `NEXT_PUBLIC_WORKOS_REDIRECT_URI=http://localhost:3000/callback`
- `BACKEND_API_URL`
- `APP_URL`

Backend:

- `WORKOS_AUTH_MODE` (default `legacy`)
- `WORKOS_CLIENT_ID`
- `WORKOS_ISSUER` (token `iss`, e.g. `https://api.workos.com/`)
- `WORKOS_JWKS_URL` (optional; derived from issuer when omitted)
- `WORKOS_MANAGEMENT_API_KEY` (optional, server-only, for profile lookup)
- `WORKOS_LINK_INTENT_TTL_SECONDS` (default `300`)
- `WORKOS_LINK_REAUTH_MAX_AGE_SECONDS` (default `900`)

Keep `WORKOS_AUTH_MODE=legacy` and `WORKOS_AUTH_ENABLED=false` in production
unless WorkOS is explicitly configured. WorkOS Staging values must not be used
for production. Keep `WORKOS_API_KEY` absent for keyless AuthKit frontend use.

## Verification limits

Backend token-validation, provisioning, explicit linking, unified authorization,
and legacy regression tests run with synthetic keys, tokens, and the isolated
PostgreSQL/Redis test services. A real hosted WorkOS Staging sign-in with
authorized credentials has not been executed in this environment and must be
verified manually before production use.
