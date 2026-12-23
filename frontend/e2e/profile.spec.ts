import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:18000";

async function register(page: Page, beforeSubmit?: () => Promise<void>) {
  const email = `profile-${Date.now()}-${randomBytes(5).toString("hex")}@example.com`;
  const password = randomBytes(24).toString("base64url");
  await page.goto("/join");
  await page.getByRole("button", { name: "Create one" }).click();
  await page.locator("#name").fill("Profile Test User");
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  if (beforeSubmit) await beforeSubmit();
  const responsePromise = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/auth/register",
  );
  await page.getByRole("button", { name: "Create Account" }).click();
  expect((await responsePromise).status()).toBe(201);
  await expect(page).toHaveURL(/\/profile$/);
  // Let the route transition finish so the profile form is not remounted mid-edit.
  await page.waitForTimeout(600);
  return { email, password };
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/join");
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  await page.getByRole("button", { name: "Execute Login" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.waitForTimeout(600);
}

async function addSkill(page: Page, skill: string) {
  await page.locator("#profile-skill-input").fill(skill);
  await page.getByRole("button", { name: "Add skill" }).click();
}

test("saves profile fields and keeps them after refresh, sign out, and a new login", async ({ page }) => {
  const { email, password } = await register(page);
  await expect(page.getByRole("heading", { level: 1, name: "Your profile" })).toBeVisible();
  const summary = page.getByRole("region", { name: "Profile summary" });
  await expect(summary.getByRole("heading", { level: 2, name: "Profile Test User" })).toBeVisible();
  await expect(summary.getByText("No bio yet.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Saved skills" }).getByText("No skills saved yet.")).toBeVisible();
  await expect(summary.getByText(email)).toHaveCount(0);

  await page.getByLabel("Display name").fill("  Ada   Lovelace Profile ");
  await page.getByLabel("Biography").fill("Line one\nLine two");
  await page.getByLabel("College or university").fill("Test Institute");
  await page.getByLabel("City or location").fill(" Pune ");
  await page.getByLabel("Avatar URL").fill("https://example.com/avatar.png");
  await page.getByLabel("GitHub URL").fill("https://github.com/ada-test");
  await page.getByLabel("LinkedIn URL").fill("https://linkedin.com/in/ada-test");
  await addSkill(page, "Python");
  await addSkill(page, "python");
  await addSkill(page, "FastAPI");
  await expect(page.getByRole("button", { name: "Remove Python" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove FastAPI" })).toBeVisible();

  const patchPromise = page.waitForResponse(
    (response) => {
      const p = new URL(response.url()).pathname;
      return (p === "/users/me" || p === "/api/backend/users/me") && response.request().method() === "PATCH";
    },
  );
  await page.getByRole("button", { name: "Save profile" }).click();
  const patchResponse = await patchPromise;
  expect(patchResponse.status()).toBe(200);
  const payload = JSON.parse(patchResponse.request().postData() ?? "{}");
  expect(payload).toMatchObject({
    name: "Ada Lovelace Profile",
    bio: "Line one\nLine two",
    college: "Test Institute",
    city: "Pune",
    avatar_url: "https://example.com/avatar.png",
    github_url: "https://github.com/ada-test",
    linkedin_url: "https://linkedin.com/in/ada-test",
    skills: ["Python", "FastAPI"],
  });
  expect(payload).not.toHaveProperty("role");
  expect(payload).not.toHaveProperty("email");
  await expect(page.getByText("Profile saved.")).toBeVisible();

  await expect(summary.getByRole("heading", { level: 2, name: "Ada Lovelace Profile" })).toBeVisible();
  await expect(summary.getByText("Line one", { exact: false })).toBeVisible();
  await expect(summary.getByText("Test Institute")).toBeVisible();
  await expect(summary.getByText("Pune", { exact: true })).toBeVisible();
  await expect(summary.getByRole("img", { name: "Ada Lovelace Profile avatar" })).toHaveAttribute(
    "src", "https://example.com/avatar.png",
  );
  await expect(summary.getByRole("link", { name: "GitHub profile" })).toHaveAttribute(
    "href", "https://github.com/ada-test",
  );
  await expect(summary.getByRole("link", { name: "LinkedIn profile" })).toHaveAttribute(
    "href", "https://linkedin.com/in/ada-test",
  );
  await expect(summary.getByRole("link", { name: `Email ${email}` })).toHaveAttribute("href", `mailto:${email}`);
  const savedSkills = page.getByRole("region", { name: "Saved skills" });
  await expect(savedSkills.getByText("Python", { exact: true })).toBeVisible();
  await expect(savedSkills.getByText("FastAPI", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open profile" }).getByRole("img", { name: "Ada Lovelace Profile avatar" }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: "Ada Lovelace Profile" })).toBeVisible();
  await expect(page.getByLabel("Display name")).toHaveValue("Ada Lovelace Profile");
  await expect(page.getByLabel("Biography")).toHaveValue("Line one\nLine two");
  await expect(page.getByLabel("College or university")).toHaveValue("Test Institute");
  await expect(page.getByLabel("City or location")).toHaveValue("Pune");
  await expect(page.getByLabel("GitHub URL")).toHaveValue("https://github.com/ada-test");
  await expect(page.getByRole("region", { name: "Saved skills" }).getByText("FastAPI", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /Sign Out/ }).click();
  await expect(page).toHaveURL(/\/join$/);
  await login(page, email, password);
  await expect(page.getByRole("heading", { level: 2, name: "Ada Lovelace Profile" })).toBeVisible();
  await expect(page.getByLabel("Biography")).toHaveValue("Line one\nLine two");
  await expect(page.getByLabel("City or location")).toHaveValue("Pune");
  await expect(page.getByRole("region", { name: "Saved skills" }).getByText("Python", { exact: true })).toBeVisible();
});

test("keeps two users' profiles separate and isolated", async ({ page, browser }) => {
  await register(page);
  await page.getByLabel("Display name").fill("User A Name");
  await page.getByLabel("Biography").fill("Only user A biography");
  await page.getByLabel("City or location").fill("Pune");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  const summaryA = page.getByRole("region", { name: "Profile summary" });
  await expect(summaryA.getByRole("heading", { level: 2, name: "User A Name" })).toBeVisible();

  const contextB = await browser.newContext({ baseURL: process.env.PLAYWRIGHT_FRONTEND_URL ?? "http://localhost:3000" });
  const pageB = await contextB.newPage();
  const summaryB = pageB.getByRole("region", { name: "Profile summary" });
  try {
    await register(pageB);
    await expect(summaryB.getByRole("heading", { level: 2, name: "Profile Test User" })).toBeVisible();
    await expect(summaryB.getByText("Only user A biography")).toHaveCount(0);
    await expect(summaryB.getByText("No bio yet.")).toBeVisible();
    await pageB.getByLabel("Display name").fill("User B Name");
    await pageB.getByLabel("Biography").fill("Only user B biography");
    await pageB.getByLabel("City or location").fill("Mumbai");
    await pageB.getByRole("button", { name: "Save profile" }).click();
    await expect(pageB.getByText("Profile saved.")).toBeVisible();
    await expect(summaryB.getByRole("heading", { level: 2, name: "User B Name" })).toBeVisible();

    await page.reload();
    await expect(summaryA.getByRole("heading", { level: 2, name: "User A Name" })).toBeVisible();
    await expect(summaryA.getByText("Only user A biography")).toBeVisible();
    await expect(summaryA.getByText("Only user B biography")).toHaveCount(0);
    await expect(page.getByLabel("City or location")).toHaveValue("Pune");

    await pageB.reload();
    await expect(summaryB.getByRole("heading", { level: 2, name: "User B Name" })).toBeVisible();
    await expect(summaryB.getByText("Only user B biography")).toBeVisible();
    await expect(pageB.getByLabel("City or location")).toHaveValue("Mumbai");
    await expect(summaryB.getByText("Only user A biography")).toHaveCount(0);
  } finally {
    await contextB.close();
  }
});

test("rejects invalid profile input and privileged field changes", async ({ page }) => {
  await register(page);
  let patchRequests = 0;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === apiBaseUrl && url.pathname === "/users/me" && request.method() === "PATCH") {
      patchRequests += 1;
    }
  });

  await page.getByLabel("Display name").fill("A");
  await page.getByLabel("GitHub URL").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Name must contain at least 2 non-space characters.")).toBeVisible();
  await expect(page.getByText("Enter a valid http or https URL.")).toBeVisible();
  await expect(page.getByText("Profile saved.")).toHaveCount(0);
  expect(patchRequests).toBe(0);

  const attempts = await page.evaluate(async (apiUrl) => {
    const csrfCookie = document.cookie.split("; ").find((item) => item.startsWith("hacktrack_csrf="));
    const csrf = csrfCookie ? decodeURIComponent(csrfCookie.split("=")[1]) : "";
    const results = [];
    for (const body of [
      { role: "admin" },
      { is_active: false },
      { is_verified: true },
      { email: "changed@example.com" },
      { github_url: "javascript:alert(1)" },
      { skills: "not-a-list" },
    ]) {
      const response = await fetch(`${apiUrl}/users/me`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: JSON.stringify(body),
      });
      results.push({ status: response.status, body: await response.json() });
    }
    return results;
  }, apiBaseUrl);
  for (const attempt of attempts) {
    expect(attempt.status).toBe(422);
    expect(attempt.body.detail).toBe("Invalid request data");
  }
  expect(attempts[0].body.errors.some((item: { field: string }) => item.field === "role")).toBe(true);
  expect(attempts[4].body.errors.some((item: { field: string }) => item.field === "github_url")).toBe(true);

  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: "Profile Test User" })).toBeVisible();
  await expect(page.locator("section[aria-label='Account details']")).toContainText("Member");
  await expect(page.getByRole("link", { name: "Admin Console" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "GitHub profile" })).toHaveCount(0);
});

test("shows no fabricated profile data on API failure and recovers on retry", async ({ page }) => {
  let failGet = true;
  let failPatch = false;
  await register(page, async () => {
    await page.route(
      (url) =>
        (url.origin === apiBaseUrl && url.pathname === "/users/me") ||
        url.pathname === "/api/backend/users/me",
      (route) => {
        const method = route.request().method();
        if ((method === "GET" && failGet) || (method === "PATCH" && failPatch)) return route.abort();
        return route.continue();
      },
    );
  });

  await expect(page.getByRole("heading", { name: "Profile could not be loaded" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Alex Chen")).toHaveCount(0);
  await expect(page.getByText("Senior Machine Learning Engineer")).toHaveCount(0);
  await expect(page.getByText("Hinjewadi, Baner, Wakad")).toHaveCount(0);
  await expect(page.getByRole("form", { name: "Edit profile" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "GitHub profile" })).toHaveCount(0);

  failGet = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Profile Test User" })).toBeVisible();

  failPatch = true;
  await page.getByLabel("Biography").fill("Unsaved biography text");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("form", { name: "Edit profile" }).getByRole("alert")).toContainText(
    "The service could not be reached.",
  );
  await expect(page.getByText("Profile saved.")).toHaveCount(0);
  const summary = page.getByRole("region", { name: "Profile summary" });
  await expect(summary.getByText("No bio yet.")).toBeVisible();
  await expect(summary.getByText("Unsaved biography text")).toHaveCount(0);

  failPatch = false;
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await expect(summary.getByText("Unsaved biography text")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Biography")).toHaveValue("Unsaved biography text");
});

test("redirects to sign in when the session expires during profile save", async ({ page, context }) => {
  const { email, password } = await register(page);
  await expect(page.getByRole("heading", { level: 2, name: "Profile Test User" })).toBeVisible();
  await context.clearCookies();
  await page.getByLabel("Biography").fill("Should not persist after expiry");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page).toHaveURL(/\/join$/);
  await login(page, email, password);
  await expect(page.getByRole("heading", { level: 2, name: "Profile Test User" })).toBeVisible();
  await expect(page.getByText("No bio yet.")).toBeVisible();
  await expect(page.getByLabel("Biography")).toHaveValue("");
});
