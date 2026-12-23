import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:8000";

const ALPHA_ID = "00000000-0000-0000-0000-000000000101";
const DELTA_ID = "00000000-0000-0000-0000-000000000104";
const EVENT_06_ID = "00000000-0000-0000-0000-000000000106";
const EVENT_08_ID = "00000000-0000-0000-0000-000000000108";

async function register(page: Page, name = "Recommendation Test User") {
  const email = `recommendations-${Date.now()}-${randomBytes(5).toString("hex")}@example.com`;
  const password = randomBytes(24).toString("base64url");
  await page.goto("/join");
  await page.getByRole("button", { name: "Create one" }).click();
  await page.locator("#name").fill(name);
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  const registration = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/auth/register",
  );
  await page.getByRole("button", { name: "Create account" }).click();
  const response = await registration;
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { user: { id: string } };
  await expect(page).toHaveURL(/\/profile$/);
  await page.waitForTimeout(300);
  return { email, password, userId: body.user.id };
}

async function csrfFromCookie(page: Page): Promise<string> {
  return page.evaluate(() => {
    const cookie = document.cookie.split("; ").find((item) => item.startsWith("hacktrack_csrf="));
    return cookie ? decodeURIComponent(cookie.split("=")[1]) : "";
  });
}

async function patchProfile(page: Page, payload: Record<string, unknown>) {
  const csrf = await csrfFromCookie(page);
  const result = await page.evaluate(
    async ({ apiUrl, body, token }) => {
      const response = await fetch(`${apiUrl}/users/me`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        body: JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    },
    { apiUrl: apiBaseUrl, body: payload, token: csrf },
  );
  expect(result.status).toBe(200);
}

async function saveEventViaApi(page: Page, eventId: string) {
  const csrf = await csrfFromCookie(page);
  const result = await page.evaluate(
    async ({ apiUrl, id, token }) => {
      const response = await fetch(`${apiUrl}/users/me/saved-events/${id}`, {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": token },
      });
      return { status: response.status, body: await response.json() };
    },
    { apiUrl: apiBaseUrl, id: eventId, token: csrf },
  );
  expect([200, 201]).toContain(result.status);
}

async function openRecommendations(page: Page) {
  await page.goto("/recommendations");
  await expect(page.getByRole("heading", { level: 1, name: "Recommendations" })).toBeVisible();
}

test("cold-start user sees honest fallback, real published events, filters, and no unpublished fixtures", async ({ page }) => {
  await register(page, "Cold Start Recommendation User");
  await openRecommendations(page);

  await expect(page.getByRole("heading", { level: 2, name: "Discovery fallback" })).toBeVisible();
  await expect(page.getByText("These are eligible upcoming published events in date order, not personalized matches.")).toBeVisible();
  const firstCard = page.getByRole("article", { name: "E2E Alpha AI Hackathon" });
  await expect(firstCard).toBeVisible();
  await expect(firstCard.getByText("published", { exact: false })).toBeVisible();
  await expect(page.getByRole("list", { name: /Why E2E Alpha AI Hackathon is recommended/ })).toHaveCount(0);

  // No old mock job/recommendation content or invented scores.
  for (const stale of [
    "Senior Full Stack Engineer",
    "Nexus Dynamics",
    "Matched Score",
    "94%",
    "Why Recommended",
    "AI Insights",
  ]) {
    await expect(page.getByText(stale)).toHaveCount(0);
  }

  await page.getByLabel("Category", { exact: true }).fill("Hackathon");
  await expect(page).toHaveURL(/category=Hackathon/);
  await expect(page.getByRole("article", { name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await expect(page.getByRole("article", { name: "E2E Nebula Security Conference" })).toBeVisible();
  for (const forbidden of [
    "E2E Hidden Draft Event",
    "E2E Cancelled Event",
    "E2E Completed Event",
  ]) {
    await expect(page.getByRole("heading", { name: forbidden })).toHaveCount(0);
    await expect(page.getByRole("article", { name: forbidden })).toHaveCount(0);
  }
});

test("personalized user sees real skill and city reasons, opens details, and profile changes recalculate results", async ({ page }) => {
  await register(page, "Personalized Recommendation User");
  await patchProfile(page, { skills: ["Python", "AI"], city: "Pune" });
  await openRecommendations(page);

  await expect(page.getByRole("heading", { level: 2, name: "Personalized for your profile" })).toBeVisible();
  const alphaCard = page.getByRole("article", { name: "E2E Alpha AI Hackathon" });
  await expect(alphaCard).toBeVisible();
  const firstArticle = page.locator("article").first();
  await expect(firstArticle).toHaveAttribute("aria-label", "E2E Alpha AI Hackathon");

  const why = alphaCard.getByRole("list", { name: "Why E2E Alpha AI Hackathon is recommended" });
  await expect(why).toContainText("Matches your AI and Python skills");
  await expect(why).toContainText("In Pune, your selected city");
  await expect(alphaCard).not.toContainText("%");
  await expect(alphaCard).not.toContainText("Popular");
  await expect(alphaCard).not.toContainText("Trending");

  await alphaCard.getByRole("link", { name: "View details for E2E Alpha AI Hackathon" }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${ALPHA_ID}$`));
  await expect(page.getByRole("heading", { level: 1, name: "E2E Alpha AI Hackathon" })).toBeVisible();

  await patchProfile(page, { skills: ["skill06"], city: "Mumbai" });
  await openRecommendations(page);
  await expect(page.getByRole("heading", { level: 2, name: "Personalized for your profile" })).toBeVisible();
  const event06Card = page.getByRole("article", { name: "E2E Event 06" });
  await expect(event06Card).toBeVisible();
  await expect(page.locator("article").first()).toHaveAttribute("aria-label", "E2E Event 06");
  await expect(event06Card.getByRole("list", { name: "Why E2E Event 06 is recommended" }))
    .toContainText("Matches your skill06 skill");
  await expect(page.getByRole("article", { name: "E2E Alpha AI Hackathon" })).toHaveCount(0);
});

test("saved-event history creates truthful category and type reasons and excludes saved events", async ({ page }) => {
  await register(page, "Saved History Recommendation User");
  await saveEventViaApi(page, DELTA_ID);
  await saveEventViaApi(page, EVENT_08_ID);
  await openRecommendations(page);

  await expect(page.getByRole("heading", { level: 2, name: "Personalized for your profile" })).toBeVisible();
  const event12Card = page.getByRole("article", { name: "E2E Event 12" });
  await expect(event12Card).toBeVisible();
  await expect(page.locator("article").first()).toHaveAttribute("aria-label", "E2E Event 12");
  const why = event12Card.getByRole("list", { name: "Why E2E Event 12 is recommended" });
  await expect(why).toContainText("Similar to Conference events you saved");
  await expect(why).toContainText("Matches event types you saved: conference");
  await expect(page.getByRole("article", { name: "E2E Delta Cloud Summit" })).toHaveCount(0);
  await expect(page.getByRole("article", { name: "E2E Event 08" })).toHaveCount(0);
});

test("saving a recommendation recalcs recommendations and keeps it in Saved Events", async ({ page }) => {
  await register(page, "Save Recommendation User");
  await patchProfile(page, { skills: ["Python"], city: null });
  await openRecommendations(page);

  const alphaCard = page.getByRole("article", { name: "E2E Alpha AI Hackathon" });
  await expect(alphaCard).toBeVisible();
  await alphaCard.getByRole("button", { name: "Save E2E Alpha AI Hackathon to saved events" }).click();

  // Saving excludes Alpha, and its Hackathon category/type now become real saved-history signals.
  await expect(page.getByRole("article", { name: "E2E Alpha AI Hackathon" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Personalized for your profile" })).toBeVisible();
  const nebulaCard = page.getByRole("article", { name: "E2E Nebula Security Conference" });
  await expect(nebulaCard).toBeVisible();
  await expect(page.locator("article").first()).toHaveAttribute("aria-label", "E2E Nebula Security Conference");
  const whyNebula = nebulaCard.getByRole("list", { name: "Why E2E Nebula Security Conference is recommended" });
  await expect(whyNebula).toContainText("Similar to Hackathon events you saved");
  await expect(whyNebula).toContainText("Matches event types you saved: hackathon");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Recommendations" })).toBeVisible();
  await expect(page.getByRole("article", { name: "E2E Alpha AI Hackathon" })).toHaveCount(0);
  await expect(page.getByRole("article", { name: "E2E Nebula Security Conference" })).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "Saved Events" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove E2E Alpha AI Hackathon from saved events" })).toBeVisible();
});

test("two users receive different recommendations and do not share profile or saved history", async ({ page, browser }) => {
  await register(page, "Recommendation User A");
  await patchProfile(page, { skills: ["Python", "AI"], city: "Pune" });
  await openRecommendations(page);
  await expect(page.locator("article").first()).toHaveAttribute("aria-label", "E2E Alpha AI Hackathon");
  await expect(page.getByRole("list", { name: "Why E2E Alpha AI Hackathon is recommended" }))
    .toContainText("In Pune, your selected city");

  const contextB = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_FRONTEND_URL ?? "http://localhost:3000",
  });
  const pageB = await contextB.newPage();
  try {
    await register(pageB, "Recommendation User B");
    await patchProfile(pageB, { skills: ["skill06"], city: "Mumbai" });
    await openRecommendations(pageB);
    await expect(pageB.locator("article").first()).toHaveAttribute("aria-label", "E2E Event 06");
    const whyB = pageB.getByRole("list", { name: "Why E2E Event 06 is recommended" });
    await expect(whyB).toContainText("Matches your skill06 skill");
    await expect(whyB).not.toContainText("saved");
    await expect(pageB.getByRole("article", { name: "E2E Alpha AI Hackathon" })).toHaveCount(0);
    await expect(pageB.getByText("In Pune, your selected city")).toHaveCount(0);
  } finally {
    await contextB.close();
  }
});

test("shows filtered empty state, out-of-range page, backend error with retry, and session expiry", async ({ page, context }) => {
  await register(page, "Error State Recommendation User");
  await openRecommendations(page);

  await page.getByLabel("Category", { exact: true }).fill("NoSuchCategory");
  await expect(page).toHaveURL(/category=NoSuchCategory/);
  await expect(page.getByRole("heading", { level: 2, name: "No recommendations match these filters" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("article", { name: "E2E Alpha AI Hackathon" })).toBeVisible();

  await page.goto("/recommendations?page=99");
  await expect(page.getByRole("heading", { level: 2, name: "No recommendations on this page" })).toBeVisible();
  await page.getByRole("button", { name: "Go to first page" }).click();
  await expect(page.getByRole("article", { name: "E2E Alpha AI Hackathon" })).toBeVisible();

  let failRecommendations = true;
  await page.route(
    (url) =>
      (url.origin === apiBaseUrl && url.pathname === "/recommendations") ||
      url.pathname === "/api/backend/recommendations",
    (route) => (failRecommendations ? route.abort() : route.continue()),
  );
  await page.goto("/recommendations");
  await expect(page.getByRole("heading", { level: 2, name: "Recommendations could not be loaded" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByText("Welcome back, Alex")).toHaveCount(0);

  failRecommendations = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("article", { name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await page.unroute(
    (url) =>
      (url.origin === apiBaseUrl && url.pathname === "/recommendations") ||
      url.pathname === "/api/backend/recommendations",
  );

  await context.clearCookies();
  await page.reload();
  await expect(page).toHaveURL(/\/join$/);
});

test("personalized user with no matches sees the no-meaningful-matches state with navigation", async ({ page }) => {
  await register(page, "No Match Recommendation User");
  await patchProfile(page, { skills: ["Rust"], city: "Delhi" });
  await openRecommendations(page);

  await expect(page.getByRole("heading", { level: 2, name: "No meaningful matches yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Complete profile" }).first()).toHaveAttribute("href", "/profile");
  await expect(page.getByRole("link", { name: "Discover events" }).first()).toHaveAttribute("href", "/discover");
  await expect(page.getByRole("article")).toHaveCount(0);
});

