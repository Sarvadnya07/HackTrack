import { expect, test } from "@playwright/test";

test("join keeps legacy forms and presents separate WorkOS Staging entry points", async ({ page }) => {
  await page.goto("/join");
  await expect(page.getByRole("heading", { name: "WorkOS Staging" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in with WorkOS" })).toHaveAttribute("href", "/sign-in");
  await expect(page.getByRole("link", { name: "Sign up with WorkOS" })).toHaveAttribute("href", "/sign-up");
  await expect(page.getByPlaceholder("developer@node.local")).toBeVisible();
  await expect(page.getByRole("button", { name: "Execute Login" })).toBeVisible();

  await page.getByRole("button", { name: "Create one" }).click();
  await expect(page.getByLabel("Name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create Account" })).toBeVisible();
});

test("sign-in creates a Staging authorization redirect and HttpOnly PKCE cookie", async ({ request }) => {
  const response = await request.get("/sign-in?returnTo=https%3A%2F%2Fattacker.invalid", {
    maxRedirects: 0,
    headers: { Accept: "text/html" },
  });
  expect(response.status()).toBe(307);

  const location = new URL(response.headers().location);
  expect(location.protocol).toBe("https:");
  expect(location.hostname).toBe("api.workos.com");
  expect(location.pathname).toBe("/user_management/authorize");
  expect(location.searchParams.get("client_id")).toMatch(/^client_/);
  expect(location.searchParams.get("redirect_uri")).toBe("http://localhost:3000/callback");
  expect(response.headers().location).not.toContain("attacker.invalid");

  const cookie = response.headers()["set-cookie"]?.toLowerCase() ?? "";
  expect(cookie).toContain("wos-auth-verifier-");
  expect(cookie).toContain("httponly");
  expect(cookie).toContain("samesite=lax");
  expect(cookie).not.toContain("; secure");
});

test("sign-up delegates to WorkOS and requests its sign-up screen", async ({ request }) => {
  const response = await request.get("/sign-up", { maxRedirects: 0, headers: { Accept: "text/html" } });
  expect(response.status()).toBe(307);
  const location = new URL(response.headers().location);
  expect(location.hostname).toBe("api.workos.com");
  expect(location.pathname).toBe("/user_management/authorize");
  expect(location.searchParams.get("client_id")).toMatch(/^client_/);
  expect(location.searchParams.get("redirect_uri")).toBe("http://localhost:3000/callback");
  expect(location.searchParams.get("screen_hint")).toBe("sign-up");
  expect(response.headers()["set-cookie"]?.toLowerCase()).toContain("httponly");
});

test("callback is registered and rejects an unauthenticated or invalid callback safely", async ({ request }) => {
  const response = await request.get("/callback", { maxRedirects: 0, headers: { Accept: "text/html" } });
  expect(response.status()).not.toBe(404);
  expect(response.status()).toBeLessThan(500);
});

test("WorkOS verification page sends unauthenticated visitors back to join", async ({ page }) => {
  await page.goto("/auth/workos/connected");
  await expect(page).toHaveURL(/\/join$/);
  await expect(page.getByPlaceholder("developer@node.local")).toBeVisible();
});
