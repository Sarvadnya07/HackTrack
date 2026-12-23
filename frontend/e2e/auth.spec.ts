import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:18000";
const expirySeconds = Number(process.env.PLAYWRIGHT_SESSION_TTL_SECONDS ?? "0");

async function register(page: Page) {
  const email = `security-${Date.now()}-${randomBytes(5).toString("hex")}@example.com`;
  const password = randomBytes(24).toString("base64url");

  await page.goto("/join");
  await page.getByRole("button", { name: "Create one" }).click();
  await page.locator("#name").fill("Security Test User");
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);

  const registrationResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/auth/register",
  );
  await page.getByRole("button", { name: "Create Account" }).click();
  const response = await registrationResponse;
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body).not.toHaveProperty("access_token");
  expect(body).not.toHaveProperty("token");
  await expect(page).toHaveURL(/\/profile$/);

  return { email, password };
}

async function submitLogin(page: Page, email: string, password: string) {
  await page.goto("/join");
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  await page.getByRole("button", { name: "Execute Login" }).click();
  await expect(page).toHaveURL(/\/profile$/);
}

test("registers and restores a cookie session after refresh", async ({ page, context }) => {
  await register(page);

  const cookies = await context.cookies(apiBaseUrl);
  const sessionCookie = cookies.find((cookie) => cookie.name === "hacktrack_session");
  expect(sessionCookie).toBeDefined();
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.sameSite).toBe("Lax");
  expect(sessionCookie?.path).toBe("/");
  expect(await page.evaluate(() => document.cookie)).not.toContain("hacktrack_session");

  const sessionStatus = await page.evaluate(async (apiUrl) => {
    const response = await fetch(`${apiUrl}/auth/session`, { credentials: "include" });
    return response.status;
  }, apiBaseUrl);
  expect(sessionStatus).toBe(200);

  await page.reload();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("status", { name: "Checking session" })).toHaveCount(0);
});

test("rejects missing and incorrect CSRF values and recovers after another login rotates the cookie", async ({
  page,
  context,
}) => {
  const { email, password } = await register(page);

  const missingTokenStatus = await page.evaluate(async (apiUrl) => {
    const response = await fetch(`${apiUrl}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
    return response.status;
  }, apiBaseUrl);
  expect(missingTokenStatus).toBe(403);

  const incorrectTokenStatus = await page.evaluate(async (apiUrl) => {
    const response = await fetch(`${apiUrl}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: { "X-CSRF-Token": "invalid-test-value" },
    });
    return response.status;
  }, apiBaseUrl);
  expect(incorrectTokenStatus).toBe(403);

  const secondPage = await context.newPage();
  await submitLogin(secondPage, email, password);
  await secondPage.reload();
  await expect(secondPage).toHaveURL(/\/profile$/);
  const previousSessionCookie = (await context.cookies(apiBaseUrl)).find(
    (cookie) => cookie.name === "hacktrack_session",
  );
  expect(previousSessionCookie).toBeDefined();

  // The other page has rotated the shared CSRF cookie. This page retains its
  // old in-memory token, so logout must refresh the nonce and retry once.
  await page.getByRole("button", { name: /Sign Out/ }).click();
  await expect(page).toHaveURL(/\/join$/);

  await context.addCookies([previousSessionCookie!]);
  const replayStatus = await page.evaluate(async (apiUrl) => {
    const response = await fetch(`${apiUrl}/auth/session`, { credentials: "include" });
    return response.status;
  }, apiBaseUrl);
  expect(replayStatus).toBe(401);

  await page.goto("/profile");
  await expect(page).toHaveURL(/\/join$/);
});

test("blocks a normal user from the administrator console and admin API", async ({ page }) => {
  await register(page);
  await expect(page.getByRole("link", { name: "Admin Console" })).toHaveCount(0);
  const adminApiStatus = await page.evaluate(async (apiUrl) => {
    const response = await fetch(`${apiUrl}/admin/users`, { credentials: "include" });
    return response.status;
  }, apiBaseUrl);
  expect(adminApiStatus).toBe(403);
  await page.goto("/overview");
  await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
});

test("allows an explicitly bootstrapped administrator to open the console", async ({ page }) => {
  const adminEmail = process.env.PLAYWRIGHT_ADMIN_EMAIL;
  const adminPassword = process.env.PLAYWRIGHT_ADMIN_PASSWORD;
  test.skip(!adminEmail || !adminPassword, "Set PLAYWRIGHT_ADMIN_EMAIL and PLAYWRIGHT_ADMIN_PASSWORD after CLI bootstrap.");
  await page.goto("/join");
  await page.locator("input[type='email']").fill(adminEmail!);
  await page.locator("input[type='password']").fill(adminPassword!);
  await page.getByRole("button", { name: "Execute Login" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  const adminLink = page.getByRole("link", { name: "Admin Console" });
  await expect(adminLink).toBeVisible();
  const adminApiStatus = await page.evaluate(async (apiUrl) => {
    const response = await fetch(`${apiUrl}/admin/users`, { credentials: "include" });
    return response.status;
  }, apiBaseUrl);
  expect(adminApiStatus).toBe(200);
  await adminLink.click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByRole("heading", { name: "Command Center" })).toBeVisible();
});

test("expires the browser session", async ({ page }) => {
  test.skip(
    !Number.isSafeInteger(expirySeconds) || expirySeconds < 1,
    "Set ACCESS_TOKEN_EXPIRE_MINUTES=1 and PLAYWRIGHT_SESSION_TTL_SECONDS=60 for expiry coverage.",
  );
  test.setTimeout((expirySeconds + 45) * 1000);

  await register(page);
  await page.waitForTimeout((expirySeconds + 2) * 1000);
  await page.reload();
  await expect(page).toHaveURL(/\/join$/);
});
