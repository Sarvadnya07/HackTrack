import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:8000";
const databaseUrl = process.env.PLAYWRIGHT_DATABASE_URL;
const backendDir = path.resolve(process.cwd(), "..", "backend");
const backendPython = process.env.PLAYWRIGHT_BACKEND_PYTHON
  ?? path.join(backendDir, "venv", "Scripts", "python.exe");

const ALPHA_ID = "00000000-0000-0000-0000-000000000101";
const CANCELLED_ID = "00000000-0000-0000-0000-000000000901";
const COMPLETED_ID = "00000000-0000-0000-0000-000000000902";
const DRAFT_ID = "00000000-0000-0000-0000-000000000900";

async function register(page: Page) {
  const email = `saved-${Date.now()}-${randomBytes(5).toString("hex")}@example.com`;
  const password = randomBytes(24).toString("base64url");
  await page.goto("/join");
  await page.getByRole("button", { name: "Create one" }).click();
  await page.locator("#name").fill("Saved Events Test User");
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  const registration = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/auth/register",
  );
  await page.getByRole("button", { name: "Create Account" }).click();
  const response = await registration;
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { user: { id: string } };
  await expect(page).toHaveURL(/\/profile$/);
  await page.waitForTimeout(300);
  return { email, password, userId: body.user.id };
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/join");
  await page.waitForTimeout(400);
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  await page.getByRole("button", { name: "Execute Login" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.waitForTimeout(300);
}

function addSavedFixtures(userId: string, eventIds: string[]) {
  expect(databaseUrl, "PLAYWRIGHT_DATABASE_URL is required for saved-event fixture rows").toBeTruthy();
  execFileSync(
    backendPython,
    ["scripts/e2e_saved_events_helper.py", "add-user-saved", userId, ...eventIds],
    {
      cwd: backendDir,
      env: { ...process.env, HACKTRACK_E2E_DATABASE_URL: databaseUrl },
      stdio: "pipe",
    },
  );
}

test("saves, syncs across Discover and Event Details, persists after refresh and login, and isolates users", async ({ page, browser }) => {
  const { email, password } = await register(page);
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: "E2E Alpha AI Hackathon" })).toBeVisible();

  const saveAlpha = page.getByRole("button", { name: "Save E2E Alpha AI Hackathon to saved events" });
  await expect(saveAlpha).toBeVisible({ timeout: 15_000 });
  await saveAlpha.click();
  const removeAlpha = page.getByRole("button", { name: "Remove E2E Alpha AI Hackathon from saved events" });
  await expect(removeAlpha).toBeVisible();
  await expect(removeAlpha).toHaveAttribute("aria-pressed", "true");

  await page.locator(`a[href="/events/${ALPHA_ID}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/events/${ALPHA_ID}$`));
  await expect(page.getByRole("heading", { level: 1, name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove E2E Alpha AI Hackathon from saved events" })).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "Saved Events" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "E2E Alpha AI Hackathon" })).toBeVisible();
  await expect(page.getByText(/1 saved event/)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: "E2E Alpha AI Hackathon" })).toBeVisible();

  await page.getByRole("button", { name: "Remove E2E Alpha AI Hackathon from saved events" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "E2E Alpha AI Hackathon" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "No saved events yet" })).toBeVisible();

  await page.getByRole("link", { name: "Discover events" }).click();
  await expect(page).toHaveURL(/\/discover$/);
  const saveAgain = page.getByRole("button", { name: "Save E2E Alpha AI Hackathon to saved events" });
  await expect(saveAgain).toBeVisible();
  await saveAgain.click();
  await expect(page.getByRole("button", { name: "Remove E2E Alpha AI Hackathon from saved events" })).toBeVisible();

  await page.getByRole("button", { name: /Sign Out/ }).click();
  await expect(page).toHaveURL(/\/join$/);
  await login(page, email, password);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 2, name: "E2E Alpha AI Hackathon" })).toBeVisible();

  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  await register(pageB);
  await pageB.goto("/dashboard");
  await expect(pageB.getByRole("heading", { name: "No saved events yet" })).toBeVisible();
  await expect(pageB.getByText("E2E Alpha AI Hackathon")).toHaveCount(0);
  await pageB.goto("/discover");
  await expect(pageB.getByRole("button", { name: "Save E2E Alpha AI Hackathon to saved events" })).toBeVisible();
  await expect(pageB.getByRole("button", { name: "Remove E2E Alpha AI Hackathon from saved events" })).toHaveCount(0);
  await contextB.close();
});

test("anonymous users are sent to join instead of saving an event", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: "E2E Alpha AI Hackathon" })).toBeVisible();
  const signInToSave = page.getByRole("button", { name: "Sign in to save E2E Alpha AI Hackathon to saved events" });
  await expect(signInToSave).toBeVisible();
  await signInToSave.click();
  await expect(page).toHaveURL(/\/join$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/join$/);
  await context.close();
});

test("API failures do not fabricate success and saved events can retry", async ({ page }) => {
  await register(page);
  await page.goto("/discover");
  const saveAlpha = page.getByRole("button", { name: "Save E2E Alpha AI Hackathon to saved events" });
  await expect(saveAlpha).toBeVisible({ timeout: 15_000 });

  await page.route(
    (url) =>
      (url.origin === apiBaseUrl && url.pathname === `/users/me/saved-events/${ALPHA_ID}`) ||
      url.pathname === `/api/backend/users/me/saved-events/${ALPHA_ID}`,
    (route) => route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Saved events service temporarily unavailable" }),
    }),
  );
  await saveAlpha.click();
  await expect(page.getByRole("alert").filter({ hasText: "Saved events service temporarily unavailable" })).toBeVisible();
  const stillUnsaved = page.getByRole("button", { name: "Save E2E Alpha AI Hackathon to saved events" });
  await expect(stillUnsaved).toBeVisible();
  await expect(stillUnsaved).toHaveAttribute("aria-pressed", "false");

  let failList = true;
  await page.route(
    (url) =>
      (url.origin === apiBaseUrl && url.pathname === "/users/me/saved-events") ||
      url.pathname === "/api/backend/users/me/saved-events",
    (route) => failList
      ? route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Saved events service temporarily unavailable" }),
      })
      : route.continue(),
  );
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Saved events could not be loaded" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("E2E Alpha AI Hackathon")).toHaveCount(0);
  failList = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "No saved events yet" })).toBeVisible();
});

test("saved events show cancelled and completed status, hide drafts, filter, and paginate", async ({ page }) => {
  test.skip(!databaseUrl, "PLAYWRIGHT_DATABASE_URL is not configured");
  const { userId } = await register(page);
  const publicIds = [
    ALPHA_ID,
    "00000000-0000-0000-0000-000000000102",
    "00000000-0000-0000-0000-000000000103",
    "00000000-0000-0000-0000-000000000104",
    "00000000-0000-0000-0000-000000000105",
    "00000000-0000-0000-0000-000000000106",
  ];
  addSavedFixtures(userId, [...publicIds, CANCELLED_ID, COMPLETED_ID, DRAFT_ID]);

  await page.goto("/dashboard");
  await expect(page.getByText(/8 saved events/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("article")).toHaveCount(6);
  await expect(page.getByRole("heading", { name: "E2E Hidden Draft Event" })).toHaveCount(0);

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("article")).toHaveCount(2);
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(page).not.toHaveURL(/page=2/);

  const cancelledCard = page.getByRole("article", { name: "E2E Cancelled Event" });
  await expect(cancelledCard).toBeVisible();
  await expect(cancelledCard.getByText("cancelled", { exact: true })).toBeVisible();
  await expect(cancelledCard.getByRole("button", { name: "Remove E2E Cancelled Event from saved events" })).toBeVisible();

  const completedCard = page.getByRole("article", { name: "E2E Completed Event" });
  await expect(completedCard).toBeVisible();
  await expect(completedCard.getByText("completed", { exact: true })).toBeVisible();
  await expect(completedCard.getByRole("button", { name: "Remove E2E Completed Event from saved events" })).toBeVisible();

  await page.getByLabel("Search saved events").fill("Cancelled");
  await expect(page).toHaveURL(/search=Cancelled/);
  await expect(page.getByRole("heading", { level: 2, name: "E2E Cancelled Event" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear saved-event filters" }).click();
  await expect(page.getByText(/8 saved events/)).toBeVisible();
});
