# WorkOS AuthKit Staging Configuration

Status: **PASS for configuration/read-back; hosted authentication NOT TESTED.**

## Verified target

- WorkOS session: authenticated administrator; personal identity omitted from this record.
- Environment: **Staging**, `sandbox: true`. The selected environment ID ends in `VYQQ`; its client ID ends in `TPF`.
- Application: existing default AuthKit application; its application ID ends in `TJDA` and its environment ID matched the selected Staging environment.
- The dashboard session and all application reads/mutations in this task targeted Staging. No Production application or Production configuration was queried or changed.

## Canonical local origin

Canonical origin: `http://localhost:3000`.

Evidence from the current checkout:

- `frontend/playwright.config.ts` defaults `PLAYWRIGHT_FRONTEND_URL` to `http://localhost:3000`, derives the webServer port from that URL, and uses `/join` as its readiness URL.
- `frontend/next.config.js` currently lists `localhost:3000` as a Server Actions allowed origin.
- `/join` exists at `frontend/src/app/(marketing)/join/page.tsx`; there are no `/callback` or `/sign-in` routes yet.
- At inspection time ports 3000 and 3100 had no listening process. No process was stopped or changed.

The prior 3100 test arrangement was not present in the current Playwright configuration, so the current project default was used. `localhost` is used consistently; `127.0.0.1` is not registered.

## Staging URLs

| Purpose | Configured URI | Independent read-back |
|---|---|---|
| OAuth callback / redirect | `http://localhost:3000/callback` | PASS |
| Initiate login | `http://localhost:3000/sign-in` | PASS |
| Default sign-out destination | `http://localhost:3000/join` | PASS |

The redirect and logout lists were empty before the change. After read-back, each contains exactly its requested URI, marked default. The initiate-login URI was previously unset and now matches the configured route.

## WorkOS operations and result

The current operation schemas were discovered with `list_operations` before writing. Redirect and logout updates replace their full lists; the existing empty lists were read first, and dry-run validation passed for each replacement.

- `setAuthkitApplicationRedirectUris`: PASS; set the single callback entry.
- `updateInitiateLoginUrl`: PASS; set the sign-in URI on the Staging default AuthKit application.
- `setAuthkitApplicationLogoutUris`: PASS; set the single default logout destination.
- Independent `defaultAuthkitApplication` read-back confirmed all three values and confirmed there were no other redirect/logout entries.
- Independent `dashboardSession` read-back confirmed the active environment remained Staging with `sandbox: true`.

No web-origin mutation was made. The AuthKit application exposes a web-origin/CORS list, which remains empty. WorkOS documents these origins for browser-based applications making requests to the WorkOS API; this design uses a Next.js server-side BFF and browser redirects to hosted AuthKit, so a browser-to-WorkOS API CORS origin is not required. This is **NOT APPLICABLE** for the planned server-side flow. See [WorkOS AuthKit API reference](https://workos.com/docs/reference/authkit) and [AuthKit Next.js SDK](https://workos.com/docs/sdks/authkit-nextjs).

## Provider readiness

The Staging AuthKit settings show these provider toggles enabled. Upstream OAuth credentials were not queried or exposed, so credential setup and actual login remain unverified:

| Provider | Staging status |
|---|---|
| Google | Enabled; upstream credentials unverified |
| GitHub | Enabled; upstream credentials unverified |
| Apple | Enabled; upstream credentials unverified |
| Microsoft | Enabled; upstream credentials unverified |

No provider credentials were created or changed. A successful provider toggle does not establish that upstream OAuth is configured or working.

## Settings deliberately left unchanged

Pre-change and post-change `authkitSettings` reads matched. Password authentication and sign-up remain enabled; email verification remains required. Password minimum length remains 10 and minimum strength remains 3. Magic Auth remains disabled. SSO remains enabled with sign-in consent enabled. MFA remains Off. Passkey authentication and progressive passkey enrollment remain disabled. AuthKit and all provider toggles retain their prior state.

No password, sign-up, email-verification, social-provider, SSO, MFA, passkey, organization, branding, domain, billing, or team settings were modified. No API key was created or secret retrieved. The checked local `.env.example`, `.env`, and `frontend/.env.local` files contain no `WORKOS_*` variable names.

## Keyless AuthKit and SDK compatibility

Keyless/public-client mode is appropriate for this sign-in-only integration. The basic flow uses PKCE and does not require `WORKOS_API_KEY`; keep that variable absent unless a later feature needs WorkOS management APIs. The official SDK guide states that keyless mode supports sign-in URLs, `handleAuth`, session refresh, `withAuth`, and `signOut`.

AUTH-03 variable names and purpose (no values are recorded here):

- `WORKOS_CLIENT_ID`: the Staging AuthKit client identifier.
- `WORKOS_COOKIE_PASSWORD`: strong secret used to encrypt the session cookie; WorkOS requires at least 32 characters.
- `NEXT_PUBLIC_WORKOS_REDIRECT_URI`: the exact configured callback URI.
- `WORKOS_API_KEY`: optional and should remain absent for the planned basic public-client flow.

The current official guide documents the AuthKit Next.js package for the App Router and provides Next.js 16 setup using `proxy.ts` and `authkitProxy()`. It lists `@workos-inc/node` peer versions 9 through 12 as compatible with keyless mode. No SDK has been installed or version-resolved in AUTH-02; AUTH-03 should select and pin a stable AuthKit package and supported Node SDK peer pair. The cookie password must be generated securely during implementation; no password was generated or saved here.

## AUTH-03 prerequisites and limits

The Staging settings now provide the URLs needed for the planned integration:

- Implement `/callback` as a route handler using `handleAuth()`.
- Implement `/sign-in` as a route handler that calls `getSignInUrl()`.
- Configure the Next.js 16 AuthKit proxy and use server-side `withAuth()` for session access.
- Keep access and refresh tokens inside the server-side encrypted session/BFF boundary; do not return raw WorkOS tokens to browser code.
- Use `signOut()` with the registered `/join` default sign-out destination.
- Implement the Next.js BFF to FastAPI bearer-token verification and existing local identity/RBAC mapping.

These routes and the BFF are **not implemented or tested in AUTH-02**. Hosted login is **NOT TESTED**. Google/GitHub/Apple/Microsoft login must not be considered functional until tested in the AUTH-03 Staging browser flow. Production redirect configuration remains **PENDING** and is outside this task.

## Repository scope

Only this documentation file is added by AUTH-02. No application source, dependency, database, or environment file was changed. Existing repository modifications were present before this task and were preserved.
