# Personalized Recommendations (HACK-INTEL-02)

HackTrack recommendations are a deterministic, explainable, rules-based ranking of upcoming published events. The implementation uses real PostgreSQL records: the authenticated user's profile (`skills`, `city`), the user's saved published events (`user_saved_events` joined to `events`), and each event's own fields. It does not use machine learning, LLMs, embeddings, vector databases, invented scores, popularity metrics, or generated explanations.

## Architecture

The flow follows the existing layers:

`GET /recommendations` → `RecommendationService` → `RecommendationRepository` → PostgreSQL

Supporting modules:

- `backend/app/services/recommendations/normalization.py` — deterministic normalization for skills, categories, event types, tags, and cities.
- `backend/app/services/recommendations/feature_builder.py` — extracts profile and saved-event signals into `UserSignals`.
- `backend/app/services/recommendations/scoring_engine.py` — weights, component scores, bounded total, and reason generation.
- `backend/app/services/recommendations/ranking_engine.py` — eligibility, fallback mode, deterministic ordering, and tie-breaking.
- `backend/app/services/recommendations/recommendation_service.py` — orchestration and database failure boundary.
- `backend/app/repositories/recommendation_repository.py` — bounded candidate selection and saved-history queries.
- `backend/app/schemas/recommendation.py` — response contract.
- `backend/app/api/routes/recommendations.py` — authenticated endpoint.

The core scoring and ranking functions are pure Python and can be tested without starting FastAPI, Next.js, or PostgreSQL.

## Candidate eligibility

A candidate must be:

- `events.lifecycle_status = 'published'`.
- Not expired under the existing `EventService.is_expired` schedule rule: `end_date` is not before the current UTC date, and `registration_deadline` is not before the current UTC time.
- Not saved by the current user. Saved events remain available on the Saved Events page; recommendations suggest new opportunities.
- Matching optional API filters (`category`, `event_type`, `city`, `difficulty`) when supplied.

Drafts are never selected. Cancelled and completed events never appear as active recommendations. An ongoing published event whose end date has not passed remains eligible. Date expiry is evaluated at read time and does not mutate event lifecycle data. City scoring requires an exact normalized city match and applies only to `offline` or `hybrid` events; an `online` event does not claim to take place in a city.

Expired/deadline state changes over time. If an event stops being eligible, its saved bookmark is unaffected because saved-event removal and visibility follow HACK-INTEL-01 rules.

## Signals and normalization

### Profile skills

`users.skills` is an array of strings. Values are trimmed, Unicode-normalized (NFKC), case-folded, and stripped of common separators (whitespace, `-`, `_`, `/`, `.`, `,`). `+` and `#` are preserved, so `C`, `C++`, and `C#` stay distinct. Combined entries in malformed/legacy values are split on comma, semicolon, or slash. Duplicate normalized keys keep the first spelling. Matching is exact key equality; no substring, fuzzy, or stemming match is used.

Event skill terms are the normalized union of `events.required_skills` and `events.tags`. Skill component score is:

`matched_event_terms / total_event_terms`

bounded to `[0, 1]`. If the profile has no skills or the event has no skill terms, the component is `0` with no reason.

### City

The user's `city` and the event's `city` are normalized with the same separator/case/whitespace cleanup. Exact equality gives a component of `1`; otherwise `0`. Missing cities never match. The explanation uses the user's selected city spelling.

### Saved-event history

Only the authenticated user's saved events whose current lifecycle is `published` are used. Cancelled, completed, draft, null, and malformed saved records are ignored. Duplicate saved event identifiers are counted once. The unique `(user_id, event_id)` constraint on `user_saved_events` already prevents duplicates in normal operation.

For each valid saved event:

- Count its normalized `category`.
- Count its normalized `event_type` when present.

A single category/type can accumulate only through repeated saves. Preference strength uses smoothed frequency:

`preference = count / (count + 2)`

Examples: one save → `0.333333`, two saves → `0.5`, five saves → `0.714286`. This makes repeated preferences stronger than isolated saves while preventing one saved event from giving a perfect component score. Scores are computed from the user's own history only and are never shared between accounts.

## Scoring formula

Default weights (engineering defaults, not trained or statistically validated):

| Component | Weight | Component value |
| --- | ---: | --- |
| Relevant skill overlap | 0.45 | matched event skill terms / all event skill terms |
| Saved-event category preference | 0.25 | `count / (count + 2)` for the event category |
| Saved-event type preference | 0.15 | `count / (count + 2)` for the event type |
| Exact normalized city match | 0.15 | `1` for matching offline/hybrid city, else `0` |

The suggested 5% profile/category component is intentionally omitted because the schema has no separate, reliable category-interest profile field. Reusing skills or free-text biography for it would duplicate another signal or create unsupported matches.

Total:

`relevance_score = sum(weight * component)` rounded to 6 decimals and bounded to `[0, 1]`.

All components are computed independently. Missing fields contribute `0`, never an accidental match. The code checks finiteness and clamps the result, so NaN or infinite values cannot be returned. `relevance_score` is an internal heuristic score for ordering. It is not a probability of attendance, success, or interest. The UI does not display it as a percentage.

Ordering:

1. `relevance_score` descending.
2. `start_date` ascending with undated events last.
3. Event UUID ascending as the final deterministic tie-breaker.

Candidates are capped at `MAX_CANDIDATE_EVENTS = 500` and selected by `start_date ASC NULLS LAST, id ASC` before ranking, so the candidate window is reproducible and bounded.

## Personalization mode and cold-start behavior

`recommendation_mode` is:

- `personalized` when the user has at least one usable signal: normalized profile skills, normalized city, or at least one valid published saved event with a usable category/type.
- `fallback` when none of those signals exist.

In `fallback` mode, eligible candidates are returned in neutral date/UUID order with `relevance_score = 0` and `reasons = []`. The UI labels this clearly as "Discovery fallback" and asks the user to add skills/city or save events. It does not claim personalization.

In `personalized` mode, events with no real match (score `0` or no reasons) are excluded. A user with signals and no matching candidates receives an empty list in personalized mode, and the UI shows "No meaningful matches yet" with links to the profile and Discover.

## Explanation reason codes

Every reason is produced only when its underlying match exists:

| Code | Meaning | `matched_values` |
| --- | --- | --- |
| `skill_match` | One or more profile skills exactly match event required skills/tags | Matched profile skill spellings |
| `saved_category_match` | Event category matches the user's saved published-event history | Matched category spelling |
| `saved_type_match` | Event type matches the user's saved published-event history | Matched event-type spelling |
| `city_match` | Offline/hybrid event city exactly matches the user's city | User's selected city spelling |

The backend returns `code`, `label`, and `matched_values`. The frontend translates these into readable sentences, for example "Matches your AI and Python skills", "In Pune, your selected city", and "Similar to Conference events you saved". A reason with no matched values is never rendered.

## API contract

### `GET /recommendations`

Requires an active authenticated session (existing HttpOnly cookie). Ownership comes only from the session; no user identifier is accepted. `Cache-Control: no-store` is set.

Query parameters:

| Parameter | Validation |
| --- | --- |
| `page` | Integer `>= 1`, default `1` |
| `page_size` | Integer `1..100`, default `10` |
| `category` | Optional text, max 100 characters |
| `event_type` | Optional text, max 100 characters |
| `city` | Optional text, max 120 characters |
| `difficulty` | Optional `beginner`, `intermediate`, `advanced`, `all_levels` |

Response (`RecommendationList`):

```json
{
  "data": [
    {
      "event": { "id": "uuid", "title": "...", "status": "published" },
      "relevance_score": 0.6,
      "reasons": [
        {
          "code": "skill_match",
          "label": "Matches your profile skills",
          "matched_values": ["AI", "Python"]
        },
        {
          "code": "city_match",
          "label": "Takes place in your selected city",
          "matched_values": ["Pune"]
        }
      ]
    }
  ],
  "pagination": {
    "page": 1,
    "page_size": 10,
    "total": 1,
    "has_next": false
  },
  "recommendation_mode": "personalized"
}
```

`event` uses the existing public `EventRead` contract. The response does not expose email, password hashes, user IDs, saved-event rows, raw profile fields, or another user's data. Pagination is applied to the ranked list after deterministic ordering and zero-score exclusion. Out-of-range pages return an empty `data` list with the actual total and `has_next: false`.

Error behavior:

- Missing, revoked, or expired sessions and deactivated accounts: `401`.
- Unrecognized role permission failure: `403` via the existing authorization dependency.
- Invalid query values: `422` using the existing contract.
- PostgreSQL/repository failure: `503` with `detail: "Recommendations service temporarily unavailable"`, `Retry-After: 5`; internal details are not returned.

## Query and performance approach

- User profile is already loaded by the authenticated-user dependency. Recommendations add two batched queries total: saved published events for the user, and bounded eligible candidates. No per-event queries are made.
- Lifecycle, schedule, filters, saved-event exclusion, ordering, and the candidate cap are applied in PostgreSQL.
- Existing indexes support the main paths (`ix_events_status`/lifecycle, `ix_events_start_date`, `ix_events_category`, `ix_events_city`, and the unique `(user_id, event_id)` index on `user_saved_events`).
- No migration or new index was added because no requirement needed a schema change and no query-plan evidence justified an index.
- No Redis cache, background worker, ML pipeline, or new infrastructure was added.

## Frontend integration

- `frontend/src/services/api.ts`: `recommendationsApi.list` uses the existing `apiRequest` client and serializes supported query parameters.
- `frontend/src/hooks/useRecommendations.ts`: TanStack Query keys are account-scoped under `["recommendations", userId, "list", params]`. Recommendations are never stored in Zustand or localStorage.
- Profile updates (`cacheProfile`) invalidate recommendation queries for that account.
- Saved-event save/remove success (`invalidateSavedEventCaches`) invalidates both saved-event lists and recommendation queries for that account.
- A `401` clears auth state through the existing API client and route protection redirects to `/join`.
- `frontend/src/app/(app)/recommendations/page.tsx` shows real event data, actual lifecycle status, valid images only, reason chips, bookmark control, details link, filters, pagination, loading/background refetch, personalized/fallback modes, no-match/no-eligible/filtered/out-of-range states, error with retry, and profile/Discover/Saved links.

## Known limitations

- Rules are lexical exact matches after normalization; aliases such as `JS` vs `JavaScript` or `ML` vs `Machine Learning` are not inferred.
- City matching is exact equality, not distance. There is no geographic coordinate or travel-time data.
- No profile category preference exists beyond saved-event history and skills.
- Saved history uses current published status, so a previously saved event that is now cancelled/completed/draft no longer contributes signals.
- Candidate selection is capped at 500; with a very large event table, older/higher-scoring candidates beyond the bounded window are not considered.
- Scores and weights are heuristic engineering defaults and are not validated against click or attendance outcomes.

## Future ML upgrade path

A later milestone can add learned ranking or embeddings without changing the API shape: keep `EventRead` candidates and stable event IDs, replace or augment `scoring_engine` behind the existing service boundary, keep explanations tied to real matched features, and add offline evaluation. This milestone does not include model training, vector storage, embeddings, LLM calls, analytics tracking, or new infrastructure.
