# Discover and Event Details frontend integration (HACK-CORE-02)

The Discover and Event Details pages use the public FastAPI event endpoints through the shared client in `frontend/src/services/api.ts`.

## Contract used

- `GET /events` with `page`, `page_size`, `search`, `category`, `event_type`, `start_from`, `start_to`, `city`, `difficulty`, `sort_by`, and `sort_order`.
- `GET /events/{event_id}` with a UUID path parameter.
- List response: `{ data: EventApiRecord[], pagination: { page, page_size, total, has_next } }`.
- Detail response: one `EventApiRecord`; absent or draft events return 404.

See `docs/event-api.md` for the full contract. Discover and Event Details keep snake_case fields from the backend and do not use an adapter layer.

## Server state

`frontend/src/app/providers.tsx` creates one `QueryClient` with a 30-second stale time, a 5-minute cache time, no refetch on window focus, and no retries for 4xx responses. Query keys are defined in `frontend/src/hooks/useDiscover.ts` and include the complete list parameters. Event data is not stored in Zustand. URL query parameters hold discovery state so refresh and sharing keep the selected search, filters, sorting, and page.

## Tests

API client tests (Node only, mocked `fetch`):

```
cd frontend
npm run test:api
```

Event browser tests against a real FastAPI and PostgreSQL stack:

1. Start an isolated loopback PostgreSQL database, run `alembic upgrade head` in `backend/`, and seed deterministic records:
   ```
   HACKTRACK_SEED_DATABASE_URL=postgresql+asyncpg://... backend/venv/Scripts/python.exe backend/scripts/seed_e2e_events.py
   ```
   The seed script refuses non-loopback hosts and upserts 15 published events, 1 cancelled event, 1 completed event, and 1 draft event.
2. Start the backend in explicit development single-process memory auth mode with `DATABASE_URL` pointing at that isolated database. Allow `http://localhost:3000` in `ALLOWED_ORIGINS` and set `AUTH_REGISTER_RATE_LIMIT` high enough for the run.
3. Run:
   ```
   cd frontend
   HACKTRACK_E2E_ISOLATED_SERVICES=1 PLAYWRIGHT_API_URL=http://localhost:8000 npx playwright test e2e/events.spec.ts
   ```

The browser suite checks real PostgreSQL records, search, combined filters, sorting, pagination, URL refresh, empty and error states, retries, draft and unavailable events, invalid identifiers, nullable fields, and that mock discovery data never appears when the API fails.

## Note on mock data

`frontend/src/services/mock/discover.ts` is no longer imported by Discover or Event Details. The file remains in the working tree because it was existing user work; it is not part of the production Discover or Event Details path. The Dashboard page still uses its own mock content and links, which is outside HACK-CORE-02 scope.
