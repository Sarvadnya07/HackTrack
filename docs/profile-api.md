# Profile API contract (HACK-CORE-03)

Self-service profile endpoints require the existing HttpOnly cookie session for an active account. Ownership comes only from the verified session. `PATCH` also requires the existing CSRF token and allowed `Origin`.

`GET /users/me` returns one `UserRead` object with `Cache-Control: no-store`. It exposes `id`, `name`, `email`, `college`, `city`, `avatar_url`, `bio`, `github_url`, `linkedin_url`, `skills`, `talent_percentile`, `resume_score`, `role`, `is_active`, `is_verified`, `created_at`, and `updated_at`. It never returns password hashes, session tokens, or internal audit fields.

`PATCH /users/me` accepts a JSON object containing only the allowlisted fields below and returns the persisted `UserRead` object. Unknown or privileged fields such as `role`, `is_active`, `is_verified`, `email`, `id`, `hashed_password`, `permissions`, `talent_percentile`, and `resume_score` are rejected with HTTP 422 and `detail: "Invalid request data"`.

| Field | Validation and normalization |
| --- | --- |
| `name` | Required when supplied; trimmed and whitespace-collapsed; 2–100 characters; `null` rejected. |
| `bio` | Optional plain text; trimmed; up to 2000 characters; `null` or empty clears to `null`. |
| `college` | Optional text; trimmed and whitespace-collapsed; up to 255 characters; `null` or empty clears to `null`. |
| `city` | Optional text; trimmed and whitespace-collapsed; up to 120 characters; `null` or empty clears to `null`. |
| `avatar_url`, `github_url`, `linkedin_url` | Optional absolute `http` or `https` URLs; up to 2048 characters; no whitespace, username, or password; invalid or non-HTTP schemes rejected; `null` or empty clears to `null`. |
| `skills` | Optional list of up to 50 strings, each 1–50 characters after trimming and whitespace collapse; deduplicated case-insensitively while preserving first spelling; `null` clears to `[]`. |

Omitted fields stay unchanged. A no-op update does not commit or change `updated_at`. A commit failure rolls back and returns HTTP 503 with `detail: "Profile service temporarily unavailable"` and `Retry-After: 5`. Deactivated accounts and revoked or missing sessions receive HTTP 401. Response errors do not expose database details.

Migration `005_user_profile_fields` adds nullable `city VARCHAR(120)`, `github_url VARCHAR(2048)`, and `linkedin_url VARCHAR(2048)` to `users`; downgrade drops only those columns. Existing `name`, `email`, `college`, `avatar_url`, `bio`, `skills`, and `updated_at` columns are reused.

The frontend reads and updates this API through `userApi.me` and `userApi.update` in `frontend/src/services/api.ts`, with TanStack Query keys `["profile", "me", userId]` and a cache refresh of both the profile query and the auth user summary after a confirmed save. The browser does not store profile data in localStorage. Biography and other user text render as plain text; external links use only validated `http`/`https` URLs.
