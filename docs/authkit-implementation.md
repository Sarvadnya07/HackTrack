# WorkOS AuthKit implementation (AUTH-03)

## Scope and status

AUTH-03 adds WorkOS AuthKit as a feature-flagged, parallel sign-in system. The legacy HackTrack authentication flow remains in place and remains responsible for HackTrack application data and authorization. This implementation does not link WorkOS identities to local accounts, provision users, or change FastAPI authentication.

The verified local Staging application is configured for `http://localhost:3000/callback`, `http://localhost:3000/sign-in`, and `http://localhost:3000/join`. Production was not accessed or changed. Social provider toggles were enabled in Staging, but upstream provider credentials and successful provider login have not been verified.

## SDK and compatibility

- `@workos-inc/authkit-nextjs` **4.6.4**
- `@workos-inc/node` **12.6.0** (required peer dependency)
- Existing Next.js **16** and React **19** versions were retained.
- The SDK is used with the App Router and Next.js 16 `src/proxy.ts` convention.

The newer stable AuthKit release available during setup required a `jose` version that was not available from the configured package registry. The latest compatible stable version installable without forcing dependencies was selected; no beta SDK or unrelated framework upgrade was used.

## Keyless configuration

The basic sign-in flow uses WorkOS public-client (keyless) mode. No `WORKOS_API_KEY` is created or required. Keep that variable absent or empty in every environment source loaded by Next.js; the local configuration validator refuses to start the enabled flow when it detects a non-empty value.

Variables and purpose:

| Variable | Purpose |
| --- | --- |
| `WORKOS_AUTH_ENABLED` | Local feature flag; defaults to disabled. |
| `WORKOS_CLIENT_ID` | Public identifier for the verified WorkOS Staging AuthKit application. |
| `WORKOS_COOKIE_PASSWORD` | Server-only password, at least 32 characters, used to encrypt AuthKit session cookies. |
| `NEXT_PUBLIC_WORKOS_REDIRECT_URI` | Registered callback URI, exactly `http://localhost:3000/callback`. |

The ignored `frontend/.env.local` is configured locally with the Staging Client ID and a generated strong cookie password. Its values are deliberately omitted here. The repository `.env.example` contains placeholders only. `.env.local` is ignored by Git. Never commit credentials or copy the cookie password into browser code, documentation, or logs.

To enable local Staging authentication, set the four variables above in `frontend/.env.local`, using the Client ID from the WorkOS Staging application, then restart the frontend. Set `WORKOS_AUTH_ENABLED=false` to disable the parallel flow. When disabled, the join page retains its existing local login and registration experience and WorkOS initiation routes return to `/join`.

## Routes and session behavior

- `GET /sign-in` calls the official `getSignInUrl()` helper in a Route Handler and redirects to the generated WorkOS authorization URL.
- `GET /sign-up` calls `getSignUpUrl()` in a Route Handler. The SDK owns PKCE and state handling.
- `GET /callback` delegates to `handleAuth()` and returns successful authentication to `/auth/workos/connected`. It does not provision or link a HackTrack account and does not persist upstream OAuth tokens.
- `src/proxy.ts` invokes the official `authkitProxy()` only when the flag and configuration are valid. It does not make WorkOS a route guard or backend authorization source. Static assets and common metadata files are excluded from its matcher.
- `/auth/workos/connected` uses server-side `withAuth()` and displays only the authenticated user's name and email. Without a WorkOS session it redirects to `/join`. The screen explains that local account linking and HackTrack data access are not enabled.
- The WorkOS-only sign-out Server Action uses the SDK `signOut()` helper. It is separate from legacy logout and uses the registered Staging default sign-out destination `/join`.

The SDK encrypts the session cookie with `WORKOS_COOKIE_PASSWORD`; its PKCE verifier is stored in an `HttpOnly` cookie. The SDK defaults to `SameSite=Lax`, and only marks cookies `Secure` when the request/redirect context is HTTPS, allowing the configured HTTP localhost development flow. The browser does not receive the access or refresh token through this implementation. The verification page is a Server Component; no AuthKit client provider or client-side token API is used. AuthKit's proxy integration is responsible for its private internal request headers and does not expose them as browser response data.

The `/join` page adds ordinary, non-prefetched links to `/sign-in` and `/sign-up` only while the feature is enabled. The existing local email/password forms remain separate. Provider buttons or enabled provider toggles do not establish that upstream credentials are configured or that those providers work.

## FastAPI and future BFF boundary

FastAPI continues to validate the legacy local session cookie. Do not send a WorkOS access token, sealed AuthKit cookie, or browser-supplied WorkOS user ID to endpoints that do not validate it. This milestone does not forward bearer tokens, provision local users, link by email, expose private application data to a WorkOS-only session, or change RBAC.

AUTH-04 must define the server-side BFF boundary and independently verify WorkOS bearer JWTs at FastAPI before forwarding authenticated API requests. AUTH-04/AUTH-05 must also settle issuer/audience/key validation, user identity mapping and linking policy, provisioning, authorization behavior, and the required regression and security tests before a cutover is considered.

## Verification and limitations

- Configuration unit tests: 7 passed.
- AuthKit enabled-flow browser tests: 5 passed. These verify local UI, authorization URL construction, PKCE cookie attributes, fixed callback behavior, and unauthenticated verification-page redirect.
- Feature-disabled browser tests: 2 passed.
- Existing frontend API Playwright tests: 27 passed.
- Scoped TypeScript check for AUTH-03 files: passed.
- Scoped ESLint: no errors; one existing unused-import warning remains in the modified join page.
- Full frontend TypeScript, lint, and production build: blocked by syntax/lint errors in pre-existing user-modified map files (`src/app/(app)/map/page.tsx` and `src/components/map/EventMap.tsx`). Those unrelated files were not changed for AUTH-03.
- `git diff --check`: reports pre-existing trailing whitespace in `README.md`; no AuthKit documentation whitespace issue was found.
- Backend regression suite was not run because AUTH-03 makes no backend changes and the isolated PostgreSQL/Redis test services were not running.
- Browser tests used a local app and did not complete hosted WorkOS authentication, email verification, or a social-provider login. The hosted Staging flow remains unverified until a user completes it in a browser.

No secrets, tokens, or private credentials are recorded in this document.
