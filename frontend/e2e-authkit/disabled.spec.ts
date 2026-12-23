import { expect, test } from "@playwright/test";

test("disabled flag preserves legacy join behavior and hides WorkOS controls", async ({ page }) => {
  await page.goto("/join");
  await expect(page.getByRole("button", { name: "Execute Login" })).toBeVisible();
  await expect(page.getByPlaceholder("developer@node.local")).toBeVisible();
  await expect(page.getByRole("link", { name: /WorkOS/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "WorkOS Staging" })).toHaveCount(0);
});

test("disabled WorkOS initiation returns to the unchanged legacy join route", async ({ request }) => {
  const response = await request.get("/sign-in", {
    maxRedirects: 0,
    headers: { Accept: "text/html" },
  });
  expect(response.status()).toBe(307);
  expect(new URL(response.headers().location).pathname).toBe("/join");
});
