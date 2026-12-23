import { expect, test } from "@playwright/test";

const API_BASE = "http://events-api.test.local";
const originalFetch = globalThis.fetch;
let eventsApi: typeof import("@/services/api").eventsApi;

const sampleRecord = {
  id: "00000000-0000-0000-0000-000000000101",
  title: "Alpha AI Hackathon",
  description: null,
  category: "Hackathon",
  event_type: null,
  tags: [],
  required_skills: ["Python"],
  difficulty: null,
  start_date: null,
  end_date: null,
  registration_deadline: null,
  timezone: "UTC",
  location: null,
  format: "online",
  venue: null,
  address: null,
  city: "Pune",
  state: null,
  country: null,
  pincode: null,
  prize_pool: null,
  organizer: null,
  organizer_url: null,
  registration_url: null,
  source_url: null,
  cover_image_url: null,
  status: "published",
  published_at: null,
  first_seen_at: "2026-12-01T00:00:00+00:00",
  last_verified_at: null,
  created_at: "2026-12-01T00:00:00+00:00",
  updated_at: "2026-12-01T00:00:00+00:00",
};

test.beforeAll(async () => {
  process.env.NEXT_PUBLIC_API_URL = API_BASE;
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
  };
  ({ eventsApi } = await import("@/services/api"));
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockFetch(status: number, body: unknown) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return calls;
}

test.describe("events API client", () => {
  test("builds the list endpoint with all supported query parameters", async () => {
    const calls = mockFetch(200, {
      data: [sampleRecord],
      pagination: { page: 2, page_size: 12, total: 17, has_next: false },
    });
    const result = await eventsApi.list({
      page: 2,
      page_size: 12,
      search: "AI hack",
      category: "Hackathon",
      event_type: "hackathon",
      start_from: "2027-01-01",
      start_to: "2027-12-31",
      city: "Pune",
      difficulty: "beginner",
      sort_by: "start_date",
      sort_order: "desc",
    });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0].url);
    expect(`${url.origin}${url.pathname}`).toBe(`${API_BASE}/events`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: "2",
      page_size: "12",
      search: "AI hack",
      category: "Hackathon",
      event_type: "hackathon",
      start_from: "2027-01-01",
      start_to: "2027-12-31",
      city: "Pune",
      difficulty: "beginner",
      sort_by: "start_date",
      sort_order: "desc",
    });
    expect(calls[0].init?.method ?? "GET").toBe("GET");
    expect(calls[0].init?.credentials).toBe("include");
    expect(result.pagination).toEqual({ page: 2, page_size: 12, total: 17, has_next: false });
  });

  test("omits undefined and empty parameters while preserving nullable fields", async () => {
    const calls = mockFetch(200, {
      data: [sampleRecord],
      pagination: { page: 1, page_size: 12, total: 1, has_next: false },
    });
    const result = await eventsApi.list({ page: 1, search: "", category: undefined, city: "Pune" });
    const url = new URL(calls[0].url);
    expect([...url.searchParams.keys()]).toEqual(["page", "city"]);
    expect(result.data[0].description).toBeNull();
    expect(result.data[0].event_type).toBeNull();
    expect(result.data[0].start_date).toBeNull();
    expect(result.data[0].registration_deadline).toBeNull();
    expect(result.data[0].prize_pool).toBeNull();
  });

  test("fetches a single event by valid UUID", async () => {
    const calls = mockFetch(200, sampleRecord);
    const result = await eventsApi.getById(sampleRecord.id);
    expect(calls[0].url).toBe(`${API_BASE}/events/${sampleRecord.id}`);
    expect(result.id).toBe(sampleRecord.id);
    expect(result.title).toBe("Alpha AI Hackathon");
  });

  test("rejects invalid identifiers before making a request", async () => {
    const calls = mockFetch(200, {});
    for (const invalid of ["not-a-uuid", "../../admin/users", "", "00000000-0000-0000-0000-00000000000g"]) {
      await expect(eventsApi.getById(invalid)).rejects.toMatchObject({
        status: 0,
        code: "INVALID_EVENT_ID",
      });
    }
    expect(calls).toHaveLength(0);
  });

  test("maps 404 to a typed error without retrying the client", async () => {
    mockFetch(404, { detail: "Event not found" });
    await expect(eventsApi.getById(sampleRecord.id)).rejects.toMatchObject({
      status: 404,
      message: "Event not found",
    });
  });

  test("maps 422 validation errors to the first backend message", async () => {
    mockFetch(422, {
      detail: "Invalid request data",
      errors: [{ field: "start_to", message: "start_to must be on or after start_from", type: "value_error" }],
    });
    await expect(eventsApi.list({ start_from: "2027-02-01", start_to: "2027-01-01" })).rejects.toMatchObject({
      status: 422,
      message: "Invalid input: start_to must be on or after start_from",
    });
  });

  test("maps server and network failures to safe errors", async () => {
    mockFetch(500, { detail: "Internal Server Error" });
    await expect(eventsApi.list({})).rejects.toMatchObject({ status: 500 });

    globalThis.fetch = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    await expect(eventsApi.list({})).rejects.toMatchObject({
      status: 0,
      message: "The service could not be reached. Check your connection and try again.",
    });
  });
});
