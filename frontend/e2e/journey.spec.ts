import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";

test("completes the Phase 1 journey from landing to persisted profile", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /Find your next developer event/i })).toBeVisible();
  await expect(page.getByText("Live Data Feed Active")).toHaveCount(0);
  await expect(page.getByText("12,000+ devs")).toHaveCount(0);
  await expect(page.getByText("Design Audit Switcher")).toHaveCount(0);

  await page.getByRole("link", { name: "Explore Events" }).click();
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByRole("heading", { level: 1, name: "Discover events" })).toBeVisible();
  await expect(page.getByText(/^17 events/)).toBeVisible();

  const firstCard = page.locator('a[href^="/events/"]').first();
  await expect(firstCard).toBeVisible();
  await firstCard.click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/i);
  await expect(page.getByRole("link", { name: "Back to events" })).toBeVisible();

  await page.goto("/join");
  await page.getByRole("button", { name: "Create one" }).click();
  const email = `journey-${Date.now()}-${randomBytes(5).toString("hex")}@example.com`;
  const password = randomBytes(24).toString("base64url");
  await page.locator("#name").fill("Journey Test User");
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  const registration = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/auth/register",
  );
  await page.getByRole("button", { name: "Create Account" }).click();
  expect((await registration).status()).toBe(201);
  await expect(page).toHaveURL(/\/profile$/);
  await page.waitForTimeout(600);

  const summary = page.getByRole("region", { name: "Profile summary" });
  await expect(summary.getByRole("heading", { level: 2, name: "Journey Test User" })).toBeVisible();
  await page.getByLabel("Biography").fill("Journey biography");
  await page.getByLabel("City or location").fill("Pune");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await expect(summary.getByText("Journey biography")).toBeVisible();

  await page.getByRole("button", { name: /Sign Out/ }).click();
  await expect(page).toHaveURL(/\/join$/);

  await page.goto("/join");
  await expect(page.getByRole("button", { name: "Execute Login" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(password);
  await page.getByRole("button", { name: "Execute Login" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.waitForTimeout(600);
  await expect(page.getByLabel("Biography")).toHaveValue("Journey biography");
  await expect(page.getByLabel("City or location")).toHaveValue("Pune");
});
