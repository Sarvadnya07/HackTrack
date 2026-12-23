# Saved Events API contract (HACK-INTEL-01)

Saved-event endpoints require the existing HttpOnly cookie session for an active account with a recognized role. Ownership is derived only from the verified session; the API accepts no client-supplied user identifier. State-changing requests (`POST`, `DELETE`) require the existing CSRF token and an allowed `Origin`, enforced by the existing middleware.

The existing `user_saved_events` table from migration `001_initial_schema` is reused. It already has `id`, `user_id` and `event_id` foreign keys with `ON DELETE CASCADE`, `status`, `scratchpad`, `calendar_synced`, `created_at`, `updated_at`, and `UNIQUE (user_id, event_id)` named `uq_user_saved_events`. The unique constraint provides the user-based lookup index and prevents duplicate bookmarks at the database level. No new migration was needed.

## Endpoints

### `GET /users/me/saved-events`

Returns the authenticated user's saved events with `Cache-Control: no-store`.

Query parameters:

| Parameter | Validation |
| --- | --- |
| `page` | Integer `>= 1`, default `1`. |
| `page_size` | Integer from `1` to `100`, default `20`. |
| `search` | Optional text, up to 200 characters; matches event title or description. |
| `category` | Optional text, up to 100 characters. |
| `event_type` | Optional text, up to 100 characters. |
| `start_from`, `start_to` | Optional `YYYY-MM-DD` dates; `start_to` cannot be before `start_from`. |
| `city` | Optional text, up to 120 characters. |
| `difficulty` | Optional value in `beginner`, `intermediate`, `advanced`, `all_levels`. |

Response:

```json
{
  "data": [
    {
      "event": { "id": "uuid", "title": "...", "status": "published" },
      "saved_at": "2026-12-17T12:00:00+00:00",
      "saved_status": "saved"
    }
  ],
  "pagination": { "page": 1, "page_size": 20, "total": 1, "has_next": false }
}
```

`event` uses the existing public `EventRead` contract. The response never exposes `user_id`, `scratchpad`, `calendar_synced`, password data, or internal database columns. Ordering is `saved_at` descending with the saved-event UUID descending as a stable tie-breaker.

Visibility rules:

- Published, cancelled and completed events are returned.
- Draft events are always excluded, even if a legacy saved row points to a draft.
- Cancelled and completed bookmarks are not deleted and show their actual lifecycle status.
- Expired dates do not delete bookmarks and do not change lifecycle status.

### `POST /users/me/saved-events/{event_id}`

Saves a published event for the authenticated user.

- `201 Created` with a `SavedEventRead` object when a new row is inserted.
- `200 OK` with the existing `SavedEventRead` object when the same user already saved the event.
- `404 Event not found` when the event is absent or still a draft.
- `409 Only published events can be saved` when the event is cancelled or completed.
- `422` for an invalid UUID or invalid request data.
- `503 Saved events service temporarily unavailable` with `Retry-After: 5` when the database transaction fails. The transaction is rolled back and the API does not report success.

Concurrent requests use PostgreSQL `INSERT ... ON CONFLICT (user_id, event_id) DO NOTHING` plus the unique constraint, so duplicates cannot be created. New rows use status `saved`. The success response is sent only after the transaction commits.

The legacy `POST /events/{event_id}/save` route remains as a deprecated compatibility wrapper over the same persistent service. It accepts the existing `status` body and returns the same saved-event record.

### `DELETE /users/me/saved-events/{event_id}`

Removes only the authenticated user's saved relationship for the event and returns `204 No Content` with an empty body and `Cache-Control: no-store`.

- Repeated removal also returns `204`, so the operation is safe to retry.
- Removal works even when the event is no longer publicly visible or is now cancelled/completed/draft.
- Another user's bookmark is never affected.
- `503 Saved events service temporarily unavailable` with `Retry-After: 5` on a database failure.

## Security and errors

- Missing, revoked or expired sessions and deactivated accounts receive `401`.
- Missing CSRF token or a disallowed `Origin` on `POST`/`DELETE` receives `403`.
- Invalid query values and malformed UUIDs receive the existing `422` contract (`detail`, `errors`).
- Repository and transaction failures return safe messages without SQL, stack traces or internal identifiers.
- Client-supplied user IDs in the body or query cannot change ownership.

## Frontend integration

The frontend uses the existing `apiRequest` client through `savedEventsApi` in `frontend/src/services/api.ts`. TanStack Query keys are account-scoped under `["saved-events", userId, ...]`. `useSavedEventIndex` builds bookmark state for Discover and Event Details, and save/remove mutations update the confirmed cache and invalidate saved-event list queries after success. No bookmark state is stored in localStorage or Zustand. Unauthenticated users are sent to `/join` instead of seeing a false saved state.
