import { expect, test } from "@playwright/test";

const API_BASE = "http://recommendations-api.test.local";
const originalFetch = globalThis.fetch;

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => {
    storage.set(key, String(value));
  },
  removeItem: (key: string) => {
    storage.delete(key);
  },
};

let recommendationsApi: typeof import("@/services/api").recommendationsApi;
let recommendationKeys: typeof import("@/hooks/useRecommendations").recommendationKeys;
let invalidateSavedEventCaches: typeof import("@/hooks/useSavedEvents").invalidateSavedEventCaches;
let savedEventKeys: typeof import("@/hooks/useSavedEvents").savedEventKeys;
let cacheProfile: typeof import("@/hooks/useProfile").cacheProfile;
let useAppStore: typeof import("@/store/useAppStore").useAppStore;
let QueryClient: typeof import("@tanstack/react-query").QueryClient;

const eventRecord = {
  id: "00000000-0000-0000-0000-000000000101",
  title: "Recommended Alpha Hackathon",
  description: "A real event record.",
  category: "Hackathon",
  event_type: "hackathon",
  tags: ["AI"],
  required_skills: ["Python"],
  difficulty: "beginner",
  start_date: "2027-01-10",
  end_date: "2027-01-12",
  registration_deadline: null,
  timezone: "UTC",
  location: null,
  format: "offline",
  venue: null,
  address: null,
  city: "Pune",
  state: null,
  country: null,
  pincode: null,
  prize_pool: null,
  organizer: "Alpha Org",
  organizer_url: null,
  registration_url: null,
  source_url: null,
  cover_image_url: null,
  status: "published" as const,
  published_at: "2026-12-01T00:00:00+00:00",
  first_seen_at: "2026-12-01T00:00:00+00:00",
  last_verified_at: null,
  created_at: "2026-12-01T00:00:00+00:00",
  updated_at: "2026-12-01T00:00:00+00:00",
};

const recommendationRecord = {
  event: eventRecord,
  relevance_score: 0.6,
  reasons: [
    { code: "skill_match" as const, label: "Matches your profile skills", matched_values: ["Python"] },
    { code: "city_match" as const, label: "Takes place in your selected city", matched_values: ["Pune"] },
  ],
};

const responseBody = {
  data: [recommendationRecord],
  pagination: { page: 2, page_size: 6, total: 7, has_next: false },
  recommendation_mode: "personalized" as const,
};

test.beforeAll(async () => {
  process.env.NEXT_PUBLIC_API_URL = API_BASE;
  ({ recommendationsApi } = await import("@/services/api"));
  ({ recommendationKeys } = await import("@/hooks/useRecommendations"));
  ({ invalidateSavedEventCaches, savedEventKeys } = await import("@/hooks/useSavedEvents"));
  ({ cacheProfile } = await import("@/hooks/useProfile"));
  ({ useAppStore } = await import("@/store/useAppStore"));
  ({ QueryClient } = await import("@tanstack/react-query"));
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockFetch(handler: (url: URL, init?: RequestInit) => { status: number; body?: unknown }) {
  const calls: Array<{ url: URL; init?: RequestInit }> = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    if (url.pathname === "/auth/csrf") {
      return new Response(JSON.stringify({ csrf_token: "recommendations-csrf-token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    const result = handler(url, init);
    return new Response(JSON.stringify(result.body ?? {}), {
      status: result.status,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return calls;
}

test("builds the recommendations endpoint with pagination and filters", async () => {
  const calls = mockFetch(() => ({ status: 200, body: responseBody }));
  const result = await recommendationsApi.list({
    page: 2,
    page_size: 6,
    category: "Hackathon",
    event_type: "hackathon",
    city: "Pune",
    difficulty: "beginner",
  });
  expect(calls).toHaveLength(1);
  const url = calls[0].url;
  expect(`${url.origin}${url.pathname}`).toBe(`${API_BASE}/recommendations`);
  expect(Object.fromEntries(url.searchParams)).toEqual({
    page: "2",
    page_size: "6",
    category: "Hackathon",
    event_type: "hackathon",
    city: "Pune",
    difficulty: "beginner",
  });
  expect(calls[0].init?.credentials).toBe("include");
  expect(calls[0].init?.method ?? "GET").toBe("GET");
  expect(result.recommendation_mode).toBe("personalized");
  expect(result.data[0].event.title).toBe("Recommended Alpha Hackathon");
  expect(result.data[0].relevance_score).toBe(0.6);
  expect(result.data[0].reasons[0]).toEqual({
    code: "skill_match",
    label: "Matches your profile skills",
    matched_values: ["Python"],
  });
  expect(result.pagination.total).toBe(7);
});

test("omits empty query values and parses fallback results without fabricated reasons", async () => {
  const calls = mockFetch(() => ({
    status: 200,
    body: {
      data: [{ event: eventRecord, relevance_score: 0, reasons: [] }],
      pagination: { page: 1, page_size: 10, total: 1, has_next: false },
      recommendation_mode: "fallback",
    },
  }));
  const result = await recommendationsApi.list({ page: 1, city: "", category: undefined });
  expect(calls[0].url.search).toBe("?page=1");
  expect(result.recommendation_mode).toBe("fallback");
  expect(result.data[0].reasons).toEqual([]);
});

test("uses account-scoped keys and does not persist recommendation data", async () => {
  expect(recommendationKeys.list("user-a", { page: 1 })).not.toEqual(
    recommendationKeys.list("user-b", { page: 1 }),
  );
  expect(recommendationKeys.list("user-a", { page: 1 })).not.toEqual(
    recommendationKeys.list("user-a", { page: 2 }),
  );
  expect(recommendationKeys.account("user-a")).toEqual(["recommendations", "user-a"]);
  expect(recommendationKeys.list("user-a", { page: 1 })).toEqual([
    "recommendations",
    "user-a",
    "list",
    { page: 1 },
  ]);
  mockFetch(() => ({ status: 200, body: responseBody }));
  await recommendationsApi.list();
  expect(storage.size).toBe(0);
});

test("maps authentication, permission, validation, outage and network failures", async () => {
  useAppStore.getState().setUser({
    id: "00000000-0000-0000-0000-000000000301",
    name: "Recommendation User",
    email: "recommendation@example.com",
    skills: [],
    role: "user",
    createdAt: "2026-12-01T00:00:00+00:00",
  });
  mockFetch(() => ({ status: 401, body: { detail: "Authentication required" } }));
  await expect(recommendationsApi.list()).rejects.toMatchObject({
    status: 401,
    message: "Authentication required",
  });
  expect(useAppStore.getState().isLoggedIn).toBe(false);

  mockFetch(() => ({ status: 403, body: { detail: "Insufficient permissions" } }));
  await expect(recommendationsApi.list()).rejects.toMatchObject({
    status: 403,
    message: "Insufficient permissions",
  });

  mockFetch(() => ({
    status: 422,
    body: {
      detail: "Invalid request data",
      errors: [{ field: "page", message: "Input should be greater than or equal to 1", type: "greater_than_equal" }],
    },
  }));
  await expect(recommendationsApi.list({ page: 0 })).rejects.toMatchObject({
    status: 422,
    message: "Invalid input: Input should be greater than or equal to 1",
  });

  mockFetch(() => ({ status: 503, body: { detail: "Recommendations service temporarily unavailable" } }));
  await expect(recommendationsApi.list()).rejects.toMatchObject({
    status: 503,
    message: "Recommendations service temporarily unavailable",
  });

  globalThis.fetch = (async () => {
    throw new TypeError("Failed to fetch");
  }) as typeof fetch;
  await expect(recommendationsApi.list()).rejects.toMatchObject({
    status: 0,
    message: "The service could not be reached. Check your connection and try again.",
  });
});

test("profile updates invalidate only that account's recommendation caches", () => {
  const queryClient = new QueryClient();
  const user = {
    id: "00000000-0000-0000-0000-000000000401",
    name: "Profile Cache User",
    email: "profile-cache@example.com",
    skills: ["Python"],
    role: "user" as const,
    createdAt: "2026-12-01T00:00:00+00:00",
  };
  const ownKey = recommendationKeys.list(user.id, { page: 1 });
  const otherKey = recommendationKeys.list("other-user", { page: 1 });
  queryClient.setQueryData(ownKey, responseBody);
  queryClient.setQueryData(otherKey, responseBody);

  cacheProfile(queryClient, { ...user, city: "Pune" });

  expect(queryClient.getQueryState(ownKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(otherKey)?.isInvalidated).toBe(false);
  expect(queryClient.getQueryData<typeof responseBody>(ownKey)).toEqual(responseBody);
});

test("bookmark save and remove invalidate recommendations and saved lists for the account", () => {
  const queryClient = new QueryClient();
  const userId = "00000000-0000-0000-0000-000000000501";
  const recommendationKey = recommendationKeys.list(userId, { page: 1 });
  const savedListKey = savedEventKeys.list(userId, { page: 1 });
  const otherRecommendationKey = recommendationKeys.list("other-user", { page: 1 });
  queryClient.setQueryData(recommendationKey, responseBody);
  queryClient.setQueryData(savedListKey, { data: [], pagination: { page: 1, page_size: 20, total: 0, has_next: false } });
  queryClient.setQueryData(otherRecommendationKey, responseBody);

  invalidateSavedEventCaches(queryClient, userId);

  expect(queryClient.getQueryState(recommendationKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(savedListKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(otherRecommendationKey)?.isInvalidated).toBe(false);
});
