import { expect, test } from "@playwright/test";

const API_BASE = "http://profile-api.test.local";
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

let userApi: typeof import("@/services/api").userApi;
let profileKeys: typeof import("@/hooks/useProfile").profileKeys;
let cacheProfile: typeof import("@/hooks/useProfile").cacheProfile;
let useAppStore: typeof import("@/store/useAppStore").useAppStore;
let QueryClient: typeof import("@tanstack/react-query").QueryClient;

const apiUser = {
  id: "00000000-0000-0000-0000-000000000201",
  name: "Profile Test User",
  email: "profile@example.com",
  college: null,
  city: "Pune",
  avatar_url: null,
  bio: null,
  github_url: "https://github.com/profile-test",
  linkedin_url: null,
  skills: ["Python"],
  talent_percentile: null,
  resume_score: null,
  role: "user",
  is_active: true,
  is_verified: false,
  created_at: "2026-12-17T00:00:00+00:00",
};

test.beforeAll(async () => {
  process.env.NEXT_PUBLIC_API_URL = API_BASE;
  ({ userApi } = await import("@/services/api"));
  ({ profileKeys, cacheProfile } = await import("@/hooks/useProfile"));
  ({ useAppStore } = await import("@/store/useAppStore"));
  ({ QueryClient } = await import("@tanstack/react-query"));
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockFetch(handler: (url: URL, init?: RequestInit) => { status: number; body: unknown }) {
  const calls: Array<{ url: URL; init?: RequestInit }> = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    if (url.pathname === "/auth/csrf") {
      return new Response(JSON.stringify({ csrf_token: "profile-csrf-token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    const result = handler(url, init);
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return calls;
}

test("retrieves the authenticated profile and maps snake_case fields", async () => {
  const calls = mockFetch(() => ({ status: 200, body: apiUser }));
  const writesBefore = storage.size;
  const profile = await userApi.me();
  expect(calls).toHaveLength(1);
  expect(`${calls[0].url.origin}${calls[0].url.pathname}`).toBe(`${API_BASE}/users/me`);
  expect(calls[0].init?.method ?? "GET").toBe("GET");
  expect(calls[0].init?.credentials).toBe("include");
  expect(profile).toMatchObject({
    id: apiUser.id,
    name: "Profile Test User",
    email: "profile@example.com",
    city: "Pune",
    githubUrl: "https://github.com/profile-test",
    skills: ["Python"],
    role: "user",
  });
  expect(profile.bio).toBeUndefined();
  expect(profile.avatar).toBeUndefined();
  expect(profile.college).toBeUndefined();
  expect(profile.linkedinUrl).toBeUndefined();
  expect(storage.size).toBe(writesBefore);
});

test("sends a PATCH with snake_case payload, nulls, CSRF token, and credentials", async () => {
  const calls = mockFetch(() => ({
    status: 200,
    body: { ...apiUser, name: "Ada Lovelace", bio: "Updated bio", city: null, skills: ["Python", "FastAPI"] },
  }));
  const updates = {
    name: "Ada Lovelace",
    bio: "Updated bio",
    college: null,
    city: null,
    skills: ["Python", "FastAPI"],
    avatar_url: "https://example.com/avatar.png",
    github_url: "https://github.com/ada",
    linkedin_url: "https://linkedin.com/in/ada",
  };
  const profile = await userApi.update(updates);
  const patchCall = calls.find((call) => call.url.pathname === "/users/me");
  expect(patchCall).toBeDefined();
  expect(patchCall?.init?.method).toBe("PATCH");
  expect(patchCall?.init?.credentials).toBe("include");
  expect(new Headers(patchCall?.init?.headers).get("X-CSRF-Token")).toBe("profile-csrf-token");
  expect(new Headers(patchCall?.init?.headers).get("Content-Type")).toBe("application/json");
  expect(JSON.parse(String(patchCall?.init?.body))).toEqual(updates);
  expect(profile.name).toBe("Ada Lovelace");
  expect(profile.bio).toBe("Updated bio");
  expect(profile.city).toBeUndefined();
  expect(profile.skills).toEqual(["Python", "FastAPI"]);
  expect(storage.get("hacktrack-store") ?? "").not.toContain("Updated bio");
});

test("maps profile validation errors to a safe message", async () => {
  mockFetch(() => ({
    status: 422,
    body: {
      detail: "Invalid request data",
      errors: [{ field: "github_url", message: "github_url must be a valid http or https URL", type: "value_error" }],
    },
  }));
  await expect(userApi.update({ github_url: "javascript:alert(1)" })).rejects.toMatchObject({
    status: 422,
    message: "Invalid input: github_url must be a valid http or https URL",
  });
});

test("clears the auth store on 401 and surfaces the error", async () => {
  useAppStore.getState().setUser({
    id: apiUser.id,
    name: "Signed In User",
    email: apiUser.email,
    skills: [],
    role: "user",
    createdAt: apiUser.created_at,
  });
  expect(useAppStore.getState().isLoggedIn).toBe(true);
  mockFetch(() => ({ status: 401, body: { detail: "Authentication required" } }));
  await expect(userApi.update({ name: "New Name" })).rejects.toMatchObject({
    status: 401,
    message: "Authentication required",
  });
  expect(useAppStore.getState().isLoggedIn).toBe(false);
  expect(useAppStore.getState().user).toBeNull();
});

test("maps network failures to a safe profile error", async () => {
  globalThis.fetch = (async () => {
    throw new TypeError("Failed to fetch");
  }) as typeof fetch;
  await expect(userApi.me()).rejects.toMatchObject({
    status: 0,
    message: "The service could not be reached. Check your connection and try again.",
  });
});

test("updates the profile query cache and auth summary after a successful mutation", async () => {
  const queryClient = new QueryClient();
  const initial = {
    id: apiUser.id,
    name: "Old Name",
    email: apiUser.email,
    skills: [],
    role: "user" as const,
    createdAt: apiUser.created_at,
  };
  const updated = { ...initial, name: "Cached Name", bio: "Cached bio", city: "Pune", skills: ["Rust"] };
  queryClient.setQueryData(profileKeys.me(apiUser.id), initial);
  cacheProfile(queryClient, updated);
  expect(queryClient.getQueryData(profileKeys.me(apiUser.id))).toEqual(updated);
  expect(useAppStore.getState().user?.name).toBe("Cached Name");
  expect(profileKeys.me(apiUser.id)).not.toEqual(profileKeys.me("other-user-id"));
  expect(storage.get("hacktrack-store") ?? "").not.toContain("Cached bio");
});
