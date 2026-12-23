import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";

test.describe("MapLibre real-browser WebGL verification", () => {
  test("loads /map with real MapLibre canvas, attribution, list toggle, and no runtime errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    // Authenticate a synthetic user in the isolated test DB since /map is protected.
    const email = `map-webgl-${Date.now()}-${randomBytes(4).toString("hex")}@example.com`;
    const password = randomBytes(24).toString("base64url");
    await page.goto("/join");
    await page.getByRole("button", { name: "Create one" }).click();
    await page.locator("#name").fill("Map WebGL Test User");
    await page.locator("input[type='email']").fill(email);
    await page.locator("input[type='password']").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/profile$/, { timeout: 15_000 });

    await page.goto("/map");

    // Verify real WebGL canvas is mounted inside MapLibre container.
    const canvas = page.locator("canvas.maplibregl-canvas");
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(200);

    // Verify WebGL context is available in this browser runtime.
    const hasWebGL = await page.evaluate(() => {
      const c = document.createElement("canvas");
      return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
    });
    expect(hasWebGL).toBe(true);

    // Verify safe static attribution links separately inside the dedicated attribution container
    // (avoids strict-mode collision with MapLibre's internal .maplibregl-ctrl-attrib links).
    const attribution = page.getByLabel("Map attribution");
    await expect(attribution).toBeVisible();
    const openFreeMapLink = attribution.getByRole("link", { name: "OpenFreeMap" });
    const openStreetMapLink = attribution.getByRole("link", { name: "OpenStreetMap" });
    await expect(openFreeMapLink).toBeVisible();
    await expect(openFreeMapLink).toHaveAttribute("href", "https://openfreemap.org/");
    await expect(openStreetMapLink).toBeVisible();
    await expect(openStreetMapLink).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
    await expect(page.getByText("Density Heatmap")).toHaveCount(0);
    await expect(page.getByText("Pune Network")).toHaveCount(0);

    // Verify map movement interaction works without crashing.
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width / 2 + 40, box!.y + box!.height / 2 + 20);
    await page.mouse.up();

    // Verify switching to List view works (exposes unmapped/null-coordinate events).
    // Use an exact accessible-name match so the toggle is not confused with the
    // "Switch to List view" text button shown next to unmapped-coordinate notices.
    await page.getByRole("button", { name: "List view", exact: true }).click();
    await expect(page.getByRole("heading", { name: "All Matching Events" })).toBeVisible();

    // Switch back to Map view.
    await page.getByRole("button", { name: "Map view", exact: true }).click();
    await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible({ timeout: 15_000 });

    expect(pageErrors).toEqual([]);
    const fatalConsoleErrors = consoleErrors.filter(
      (text) => !text.includes("NEXT_PUBLIC_MAP_STYLE_URL") && !text.includes("Failed to load resource")
    );
    expect(fatalConsoleErrors).toEqual([]);
  });
});
