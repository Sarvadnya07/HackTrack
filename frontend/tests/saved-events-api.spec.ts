import { expect, test } from "@playwright/test";

const API_BASE = "http://saved-events-api.test.local";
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

let savedEventsApi: typeof import("@/services/api").savedEventsApi;
let savedEventKeys: typeof import("@/hooks/useSavedEvents").savedEventKeys;
let fetchSavedEventIndex: typeof import("@/hooks/useSavedEvents").fetchSavedEventIndex;
let useAppStore: typeof import("@/store/useAppStore").useAppStore;

const eventRecord = {
  id: "00000000-0000-0000-0000-000000000101",
  title: "Saved Alpha Hackathon",
  description: null,
  category: "Hackathon",
  event_type: "hackathon",
  tags: [],
  required_skills: [],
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

const savedRecord = {
  event: eventRecord,
  saved_at: "2026-12-17T10:00:00+00:00",
  saved_status: "saved",
};

test.beforeAll(async () => {
  process.env.NEXT_PUBLIC_API_URL = API_BASE;
  ({ savedEventsApi } = await import("@/services/api"));
  ({ savedEventKeys, fetchSavedEventIndex } = await import("@/hooks/useSavedEvents"));
  ({ useAppStore } = await import("@/store/useAppStore"));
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
      return new Response(JSON.stringify({ csrf_token: "saved-csrf-token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    const result = handler(url, init);
    if (result.status === 204) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(result.body ?? {}), {
      status: result.status,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return calls;
}

test("builds the saved-events list endpoint with pagination and filters", async () => {
  const calls = mockFetch(() => ({
    status: 200,
    body: { data: [savedRecord], pagination: { page: 2, page_size: 6, total: 7, has_next: false } },
  }));
  const result = await savedEventsApi.list({
    page: 2,
    page_size: 6,
    search: "Alpha hack",
    category: "Hackathon",
    event_type: "hackathon",
    start_from: "2027-01-01",
    start_to: "2027-12-31",
    city: "Pune",
    difficulty: "beginner",
  });
  expect(calls).toHaveLength(1);
  const url = calls[0].url;
  expect(`${url.origin}${url.pathname}`).toBe(`${API_BASE}/users/me/saved-events`);
  expect(Object.fromEntries(url.searchParams)).toEqual({
    page: "2",
    page_size: "6",
    search: "Alpha hack",
    category: "Hackathon",
    event_type: "hackathon",
    start_from: "2027-01-01",
    start_to: "2027-12-31",
    city: "Pune",
    difficulty: "beginner",
  });
  expect(calls[0].init?.credentials).toBe("include");
  expect(result.data[0].event.title).toBe("Saved Alpha Hackathon");
  expect(result.pagination.total).toBe(7);
});

test("saves an event with POST, credentials, and CSRF token", async () => {
  const calls = mockFetch((url) => {
    if (url.pathname === "/auth/csrf") return { status: 200, body: { csrf_token: "saved-csrf-token" } };
    return { status: 201, body: savedRecord };
  });
  const result = await savedEventsApi.save(eventRecord.id);
  const post = calls.find((call) => call.url.pathname === `/users/me/saved-events/${eventRecord.id}`);
  expect(post?.init?.method).toBe("POST");
  expect(post?.init?.credentials).toBe("include");
  expect(new Headers(post?.init?.headers).get("X-CSRF-Token")).toBe("saved-csrf-token");
  expect(result.event.id).toBe(eventRecord.id);
  expect(storage.get("hacktrack-store") ?? "").not.toContain(eventRecord.id);
});

test("removes an event with DELETE and handles a 204 response", async () => {
  const calls = mockFetch((url) => {
    if (url.pathname === "/auth/csrf") return { status: 200, body: { csrf_token: "saved-csrf-token" } };
    return { status: 204 };
  });
  await expect(savedEventsApi.remove(eventRecord.id)).resolves.toBeUndefined();
  const deletion = calls.find((call) => call.url.pathname === `/users/me/saved-events/${eventRecord.id}`);
  expect(deletion?.init?.method).toBe("DELETE");
  expect(new Headers(deletion?.init?.headers).get("X-CSRF-Token")).toBe("saved-csrf-token");
});

test("rejects malformed event identifiers before calling the API", async () => {
  const calls = mockFetch(() => ({ status: 200, body: savedRecord }));
  for (const invalid of ["not-a-uuid", "../../admin/users", "", "00000000-0000-0000-0000-00000000000g"]) {
    await expect(savedEventsApi.save(invalid)).rejects.toMatchObject({ status: 0, code: "INVALID_EVENT_ID" });
    await expect(savedEventsApi.remove(invalid)).rejects.toMatchObject({ status: 0, code: "INVALID_EVENT_ID" });
  }
  expect(calls).toHaveLength(0);
});

test("maps duplicate, conflict, validation, authentication and outage responses", async () => {
  mockFetch(() => ({ status: 200, body: savedRecord }));
  await expect(savedEventsApi.save(eventRecord.id)).resolves.toMatchObject({ saved_status: "saved" });

  mockFetch(() => ({ status: 409, body: { detail: "Only published events can be saved" } }));
  await expect(savedEventsApi.save(eventRecord.id)).rejects.toMatchObject({
    status: 409,
    message: "Only published events can be saved",
  });

  mockFetch(() => ({ status: 404, body: { detail: "Event not found" } }));
  await expect(savedEventsApi.remove(eventRecord.id)).rejects.toMatchObject({
    status: 404,
    message: "Event not found",
  });

  mockFetch(() => ({
    status: 422,
    body: {
      detail: "Invalid request data",
      errors: [{ field: "page", message: "Input should be greater than or equal to 1", type: "greater_than_equal" }],
    },
  }));
  await expect(savedEventsApi.list({ page: 0 })).rejects.toMatchObject({
    status: 422,
    message: "Invalid input: Input should be greater than or equal to 1",
  });

  mockFetch(() => ({ status: 503, body: { detail: "Saved events service temporarily unavailable" } }));
  await expect(savedEventsApi.list()).rejects.toMatchObject({
    status: 503,
    message: "Saved events service temporarily unavailable",
  });
});

test("clears authentication state on 401 and maps network failure safely", async () => {
  useAppStore.getState().setUser({
    id: "00000000-0000-0000-0000-000000000301",
    name: "Saved User",
    email: "saved@example.com",
    skills: [],
    role: "user",
    createdAt: "2026-12-01T00:00:00+00:00",
  });
  mockFetch(() => ({ status: 401, body: { detail: "Authentication required" } }));
  await expect(savedEventsApi.save(eventRecord.id)).rejects.toMatchObject({
    status: 401,
    message: "Authentication required",
  });
  expect(useAppStore.getState().isLoggedIn).toBe(false);

  globalThis.fetch = (async () => {
    throw new TypeError("Failed to fetch");
  }) as typeof fetch;
  await expect(savedEventsApi.remove(eventRecord.id)).rejects.toMatchObject({
    status: 0,
    message: "The service could not be reached. Check your connection and try again.",
  });
});

test("builds a complete account-scoped saved-event index across pages", async () => {
  let pageRequests = 0;
  const calls = mockFetch((url) => {
    pageRequests += 1;
    const page = Number(url.searchParams.get("page"));
    if (page === 1) {
      return {
        status: 200,
        body: { data: [savedRecord], pagination: { page: 1, page_size: 100, total: 2, has_next: true } },
      };
    }
    return {
      status: 200,
      body: {
        data: [{ ...savedRecord, event: { ...eventRecord, id: "00000000-0000-0000-0000-000000000102", title: "Second Saved" } }],
        pagination: { page: 2, page_size: 100, total: 2, has_next: false },
      },
    };
  });
  const index = await fetchSavedEventIndex();
  expect(pageRequests).toBe(2);
  expect(index.map((item) => item.event.id)).toEqual([eventRecord.id, "00000000-0000-0000-0000-000000000102"]);
  expect(calls.every((call) => call.url.pathname === "/users/me/saved-events")).toBe(true);
  expect(savedEventKeys.index("user-a")).not.toEqual(savedEventKeys.index("user-b"));
  expect(savedEventKeys.list("user-a", { page: 1 })).not.toEqual(savedEventKeys.list("user-b", { page: 1 }));
  expect(savedEventKeys.index("user-a")).toEqual(["saved-events", "user-a", "index"]);
});

test("the Zustand store does not persist bookmark collections", () => {
  const state = useAppStore.getState() as unknown as Record<string, unknown>;
  expect("savedEvents" in state).toBe(false);
  expect("addSavedEvent" in state).toBe(false);
  expect("removeSavedEvent" in state).toBe(false);
  expect(storage.size).toBe(0);
});
