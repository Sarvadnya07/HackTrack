import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";

const testPassword = randomBytes(18).toString("base64url");

test("fresh sign-in form starts empty and identifies both credential fields correctly", async ({ page }) => {
  await page.goto("/join");

  const email = page.getByLabel("Email address");
  const password = page.getByLabel("Password", { exact: true });

  await expect(email).toHaveValue("");
  await expect(password).toHaveValue("");
  await expect(email).toHaveAttribute("id", "email");
  await expect(email).toHaveAttribute("name", "email");
  await expect(email).toHaveAttribute("type", "email");
  await expect(email).toHaveAttribute("autocomplete", "username");
  await expect(password).toHaveAttribute("id", "password");
  await expect(password).toHaveAttribute("name", "password");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveAttribute("autocomplete", "current-password");

  const pageText = await page.locator("body").innerText();
  expect(pageText).not.toContain("llama-3.3-70b-versatile");
  await expect(page.getByRole("button", { name: /GitHub|Google/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Create one" }).click();
  await expect(page.getByLabel("Name")).toHaveAttribute("autocomplete", "name");
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("autocomplete", "new-password");
});

test("rejects empty and malformed credentials without sending a login request or overwriting user input", async ({ page }) => {
  const submitted: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/auth/login") submitted.push(request.url());
  });

  await page.goto("/join");
  const email = page.getByLabel("Email address");
  const password = page.getByLabel("Password", { exact: true });

  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  await expect(page.getByText("Enter your password.")).toBeVisible();

  const suspiciousValue = "llama-3.3-70b-versatile";
  await email.fill(suspiciousValue);
  await password.fill(testPassword);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByText(/Enter a valid email address/)).toBeVisible();
  await expect(email).toHaveValue(suspiciousValue);
  await expect(password).toHaveValue(testPassword);
  expect(submitted).toHaveLength(0);

  const storage = await page.evaluate(() =>
    JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }),
  );
  expect(storage).not.toContain(suspiciousValue);
  expect(storage).not.toContain(testPassword);
});

test("shows a loading state, blocks repeated submission, and returns a safe server error", async ({ page }) => {
  let loginRequests = 0;
  let releaseLogin = () => {};
  const loginGate = new Promise<void>((resolve) => {
    releaseLogin = resolve;
  });

  await page.route("**/auth/login", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    loginRequests += 1;
    await loginGate;
    await route.continue();
  });

  await page.goto("/join");
  const emailValue = `missing-${Date.now()}-${randomBytes(4).toString("hex")}@example.com`;
  await page.getByLabel("Email address").fill(emailValue);
  await page.getByLabel("Password", { exact: true }).fill(testPassword);

  await page.getByRole("button", { name: "Sign in" }).click();
  const pending = page.getByRole("button", { name: "Signing in..." });
  await expect(pending).toBeDisabled();
  await expect(pending).toHaveAttribute("aria-busy", "true");
  await expect.poll(() => loginRequests).toBe(1);

  await page.evaluate(() => document.querySelector<HTMLButtonElement>('button[type="submit"]')?.click());
  expect(loginRequests).toBe(1);

  releaseLogin();
  const alert = page.locator("form").getByRole("alert");
  await expect(alert).toContainText("Invalid email or password.");
  await expect(alert).not.toContainText(emailValue);
  await expect(page.getByLabel("Email address")).toHaveValue(emailValue);
});

test("supports keyboard focus and Enter submission with visible validation", async ({ page }) => {
  await page.goto("/join");
  const email = page.getByLabel("Email address");
  const password = page.getByLabel("Password", { exact: true });

  await email.focus();
  await expect(email).toBeFocused();
  await page.keyboard.type("not-an-email");
  await page.keyboard.press("Tab");
  await expect(password).toBeFocused();
  await page.keyboard.type(testPassword);
  await page.keyboard.press("Enter");

  await expect(page.getByText(/Enter a valid email address/)).toBeVisible();
  await expect(page).toHaveURL(/\/join$/);
});

test("keeps the form usable without horizontal overflow at desktop, tablet, mobile and short heights", async ({ page }) => {
  const viewports = [
    { width: 1280, height: 720 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
    { width: 1280, height: 500 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/join");

    await expect(page.getByLabel("Email address")).toBeVisible();
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

    const accountSwitch = page.getByRole("button", { name: "Create one" });
    await accountSwitch.scrollIntoViewIfNeeded();
    await expect(accountSwitch).toBeVisible();
    const accountSwitchBox = await accountSwitch.boundingBox();
    expect(accountSwitchBox).not.toBeNull();
  }
});
