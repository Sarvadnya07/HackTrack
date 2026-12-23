import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const ALPHA_ID = "00000000-0000-0000-0000-000000000101";
const NULLABLE_ID = "00000000-0000-0000-0000-000000000115";
const DRAFT_ID = "00000000-0000-0000-0000-000000000900";
const COMPLETED_ID = "00000000-0000-0000-0000-000000000902";
const UNAVAILABLE_ID = "00000000-0000-0000-0000-000000000999";
const NEBULA_ID = "00000000-0000-0000-0000-000000000105";
const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:18000";

async function register(page: Page) {
  const email = `events-${Date.now()}-${randomBytes(5).toString("hex")}@example.com`;
  const password = randomBytes(24).toString("base64url");
  await page.goto("/join");
  await page.getByRole("button", { name: "Create one" }).click();
  await page.locator("#name").fill("Event Test User");
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  const responsePromise = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/auth/register",
  );
  await page.getByRole("button", { name: "Create account" }).click();
  expect((await responsePromise).status()).toBe(201);
  await expect(page).toHaveURL(/\/profile$/);
}

async function openDiscover(page: Page) {
  await register(page);
  await page.goto("/discover");
  await expect(page.getByText(/^17 events/)).toBeVisible();
}

const cardLinks = (page: Page) => page.locator('a[href^="/events/"]');

test("loads PostgreSQL events, excludes drafts, and paginates with refreshable URL state", async ({ page }) => {
  await openDiscover(page);
  await expect(page.getByRole("heading", { name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "E2E Hidden Draft Event" })).toHaveCount(0);
  await expect(cardLinks(page)).toHaveCount(12);

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("heading", { name: "E2E Completed Event" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "E2E Cancelled Event" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "E2E Hidden Draft Event" })).toHaveCount(0);
  await expect(cardLinks(page)).toHaveCount(5);

  await page.reload();
  await expect(page.getByRole("heading", { name: "E2E Completed Event" })).toBeVisible();
  await expect(page).toHaveURL(/page=2/);

  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(page).not.toHaveURL(/page=2/);
  await expect(page.getByRole("heading", { name: "E2E Alpha AI Hackathon" })).toBeVisible();
});

test("searches real records, shows search-specific empty state, and restores default discovery", async ({ page }) => {
  await openDiscover(page);
  const search = page.getByLabel("Search events");
  await search.fill("Nebula");
  await expect(page).toHaveURL(/search=Nebula/);
  await expect(page.getByRole("heading", { name: "E2E Nebula Security Conference" })).toBeVisible();
  await expect(page.getByText(/^1 event\b/)).toBeVisible();
  await expect(cardLinks(page)).toHaveCount(1);

  await search.fill("zzzz-no-match");
  await expect(page).toHaveURL(/search=zzzz-no-match/);
  await expect(page.getByRole("heading", { name: "No events match your search" })).toBeVisible();
  await expect(cardLinks(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(page).not.toHaveURL(/search=/);
  await expect(page.getByText(/^17 events/)).toBeVisible();

  await page.getByLabel("City").fill("Atlantis");
  await expect(page).toHaveURL(/city=Atlantis/);
  await expect(page.getByRole("heading", { name: "No events match these filters" })).toBeVisible();
  await expect(cardLinks(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.getByText(/^17 events/)).toBeVisible();
});

test("combines category, event type, city, difficulty, date, and search filters", async ({ page }) => {
  await openDiscover(page);
  const sidebar = page.getByRole("complementary", { name: "Event filters" });
  await sidebar.getByLabel("Category").fill("Workshop");
  await sidebar.getByLabel("Event type").fill("workshop");
  await sidebar.getByLabel("City").fill("Mumbai");
  await sidebar.getByLabel("Difficulty").selectOption("intermediate");
  await sidebar.getByLabel("Starts after").fill("2027-02-01");
  await sidebar.getByLabel("Starts before").fill("2027-02-28");

  await expect(page).toHaveURL(/category=Workshop/);
  await expect(page).toHaveURL(/event_type=workshop/);
  await expect(page).toHaveURL(/city=Mumbai/);
  await expect(page).toHaveURL(/difficulty=intermediate/);
  await expect(page).toHaveURL(/start_from=2027-02-01/);
  await expect(page).toHaveURL(/start_to=2027-02-28/);
  await expect(page.getByRole("heading", { name: "E2E Beta Robotics Workshop" })).toBeVisible();
  await expect(page.getByText(/^1 event\b/)).toBeVisible();
  await expect(cardLinks(page)).toHaveCount(1);

  await page.getByLabel("Search events").fill("Beta");
  await expect(page.getByRole("heading", { name: "E2E Beta Robotics Workshop" })).toBeVisible();
  await expect(cardLinks(page)).toHaveCount(1);

  await page.reload();
  await expect(page.getByRole("heading", { name: "E2E Beta Robotics Workshop" })).toBeVisible();
  await expect(cardLinks(page)).toHaveCount(1);
});

test("sorts results with allowlisted backend sort values", async ({ page }) => {
  await openDiscover(page);
  await page.getByLabel("Sort events").selectOption("title:asc");
  await expect(page).toHaveURL(/sort_by=title/);
  await expect(page).toHaveURL(/sort_order=asc/);
  await expect(cardLinks(page).first()).toHaveAttribute("href", `/events/${ALPHA_ID}`);

  await page.getByLabel("Sort events").selectOption("title:desc");
  await expect(page).toHaveURL(/sort_order=desc/);
  await expect(cardLinks(page).first()).toHaveAttribute("href", `/events/${NEBULA_ID}`);

  await page.getByLabel("Sort events").selectOption("start_date:desc");
  await expect(page).toHaveURL(/sort_by=start_date/);
  await expect(cardLinks(page).first()).toHaveAttribute("href", `/events/${COMPLETED_ID}`);
});

test("shows an API error without mock events, then recovers on retry", async ({ page }) => {
  await register(page);
  let failList = true;
  await page.route(
    (url) =>
      (url.origin === apiBaseUrl && url.pathname === "/events") ||
      url.pathname === "/api/backend/events",
    (route) => (failList ? route.abort() : route.continue()),
  );
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: "Events could not be loaded" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(cardLinks(page)).toHaveCount(0);
  for (const mockTitle of [
    "Pune Global AI Hackathon 2024",
    "Decentralize Pune",
    "UI/UX Jam 2024",
    "Pune Cloud Summit 2024",
  ]) {
    await expect(page.getByText(mockTitle)).toHaveCount(0);
  }

  failList = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await expect(page.getByText(/^17 events/)).toBeVisible();
});

test("opens real event details from Discover and keeps them after refresh", async ({ page }) => {
  await openDiscover(page);
  await page.locator(`a[href="/events/${ALPHA_ID}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/events/${ALPHA_ID}$`));
  await expect(page.getByRole("heading", { level: 1, name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await expect(page.getByText("Quantum agents and retrieval pipelines for developers.")).toBeVisible();
  await expect(page.getByText(/Organized by Alpha Org/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Organizer website" })).toHaveAttribute(
    "href",
    "https://example.com/org/alpha",
  );
  await expect(page.getByText("Alpha Hall, Pune, Maharashtra, India")).toBeVisible();
  await expect(page.getByText("AI", { exact: true })).toBeVisible();
  await expect(page.getByText("Python", { exact: true })).toBeVisible();
  const information = page.locator("dl");
  await expect(information).toContainText("Registration deadline");
  await expect(information).toContainText("beginner");
  await expect(information).toContainText("offline");
  await expect(information).toContainText("Asia/Kolkata");
  await expect(information).toContainText("$1,000");
  await expect(page.getByRole("link", { name: /Visit registration page/ })).toHaveAttribute(
    "href",
    "https://example.com/register/alpha",
  );
  await expect(page.getByRole("link", { name: /View original event listing/ })).toHaveAttribute(
    "href",
    "https://example.com/source/alpha",
  );
  await expect(page.getByText(/Last verified/)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await expect(page.getByText("Quantum agents and retrieval pipelines for developers.")).toBeVisible();
});

test("blocks draft events, unavailable events, and invalid identifiers", async ({ page }) => {
  await register(page);
  const requestedUrls: string[] = [];
  page.on("request", (request) => requestedUrls.push(request.url()));

  await page.goto(`/events/${DRAFT_ID}`);
  await expect(page.getByRole("heading", { name: "Event not found" })).toBeVisible();
  await expect(page.getByText("E2E Hidden Draft Event")).toHaveCount(0);

  await page.goto(`/events/${UNAVAILABLE_ID}`);
  await expect(page.getByRole("heading", { name: "Event not found" })).toBeVisible();

  await page.goto("/events/not-a-uuid");
  await expect(page.getByRole("heading", { name: "Invalid event link" })).toBeVisible();
  expect(requestedUrls.some((url) => url === `${apiBaseUrl}/events/not-a-uuid`)).toBe(false);
});

test("preserves nullable event fields without fabricated values", async ({ page }) => {
  await register(page);
  await page.goto(`/events/${NULLABLE_ID}`);
  await expect(page.getByRole("heading", { level: 1, name: "E2E Event 15" })).toBeVisible();
  await expect(page.getByText("A description has not been provided.")).toBeVisible();
  await expect(page.getByText("A registration link has not been provided.")).toBeVisible();
  await expect(page.getByText(/Organized by/)).toHaveCount(0);
  await expect(page.getByText("Registration deadline")).toHaveCount(0);
  await expect(page.getByText("Difficulty")).toHaveCount(0);
  await expect(page.getByText("Prize pool")).toHaveCount(0);
  await expect(page.getByLabel("Event tags")).toHaveCount(0);
  const information = page.locator("dl");
  await expect(information).toContainText("online");
  await expect(information).toContainText("UTC");
  const text = await page.locator("main").last().innerText();
  expect(text).not.toMatch(/undefined|NaN/);
});

test("handles detail network failure with retry and no fabricated content", async ({ page }) => {
  await register(page);
  let failDetail = true;
  await page.route(
    (url) =>
      (url.origin === apiBaseUrl && url.pathname === `/events/${ALPHA_ID}`) ||
      url.pathname === `/api/backend/events/${ALPHA_ID}`,
    (route) => (failDetail ? route.abort() : route.continue()),
  );
  await page.goto(`/events/${ALPHA_ID}`);
  await expect(page.getByRole("heading", { name: "Event details could not be loaded" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByText("E2E Alpha AI Hackathon")).toHaveCount(0);

  failDetail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "E2E Alpha AI Hackathon" })).toBeVisible();
});

test("shows invalid filter states and recovers from an out-of-range page", async ({ page }) => {
  await register(page);
  await page.goto("/discover?page=99");
  await expect(page.getByRole("heading", { name: "No events on this page" })).toBeVisible();
  await expect(page.getByText(/17 matching events/)).toBeVisible();
  await page.getByRole("button", { name: "Go to first page" }).click();
  await expect(page.getByText(/^17 events/)).toBeVisible();

  for (const query of [
    "page=abc",
    "page=0",
    "sort_by=unknown",
    "difficulty=expert",
    "start_from=2027-02-31",
    "start_from=2027-05-01&start_to=2027-01-01",
  ]) {
    await page.goto(`/discover?${query}`);
    await expect(page.getByRole("heading", { name: "This discovery link has invalid filters" })).toBeVisible();
    await expect(cardLinks(page)).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Reset discovery" }).click();
  await expect(page.getByText(/^17 events/)).toBeVisible();
});
