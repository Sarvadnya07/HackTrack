import { expect, test, type Page } from "@playwright/test";

const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:18000";
const strongPassword = "StrongTestPassword!2026";

async function registerUser(page: Page, prefix: string) {
  const email = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}@hacktrack-qa.com`;
  await page.goto("/join");
  await page.getByRole("button", { name: "Create one" }).click();
  await page.locator("input[type='text']").first().fill(`QA ${prefix}`);
  await page.locator("input[type='email']").fill(email);
  await page.locator("input[type='password']").fill(strongPassword);
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page).toHaveURL(/\/profile$/, { timeout: 15_000 });
  return { email, password: strongPassword };
}

test("full event submission, isolation, admin moderation, and publish lifecycle", async ({ browser }) => {
  const adminEmail = process.env.PLAYWRIGHT_ADMIN_EMAIL;
  const adminPassword = process.env.PLAYWRIGHT_ADMIN_PASSWORD;
  test.skip(!adminEmail || !adminPassword, "Set PLAYWRIGHT_ADMIN_EMAIL and PLAYWRIGHT_ADMIN_PASSWORD for moderation E2E.");

  const submitterContext = await browser.newContext();
  const otherContext = await browser.newContext();
  const adminContext = await browser.newContext();
  const submitterPage = await submitterContext.newPage();
  const otherPage = await otherContext.newPage();
  const adminPage = await adminContext.newPage();

  const uniqueTitle = `E2E Moderated Hack ${Date.now()}`;
  const rejectedTitle = `E2E Rejected Hack ${Date.now()}`;
  const changesTitle = `E2E Changes Hack ${Date.now()}`;

  try {
    // 1. Submitter registers & submits a valid event
    await registerUser(submitterPage, "submitter");
    await submitterPage.goto("/submit");
    await expect(submitterPage.getByRole("heading", { name: "Submit an Event" })).toBeVisible();

    await submitterPage.getByLabel("Title *").fill(uniqueTitle);
    await submitterPage.getByLabel("Organizer").fill("Pune QA Guild");
    await submitterPage.getByLabel("Category *").fill("Hackathon");
    await submitterPage.getByLabel("Format").selectOption("offline");
    await submitterPage.getByLabel("City").fill("Pune");
    await submitterPage.getByLabel("Start date").fill("2027-11-15");
    await submitterPage.getByLabel("End date").fill("2027-11-16");
    await submitterPage.getByLabel("Registration URL").fill("https://example.org/qa-hack");
    await submitterPage.getByRole("button", { name: "Submit for review" }).click();

    await expect(submitterPage.getByRole("status")).toContainText("submitted for moderator review");
    await expect(submitterPage.getByText(uniqueTitle)).toBeVisible();
    await expect(submitterPage.getByText("pending", { exact: true }).first()).toBeVisible();

    // Submit two additional items for reject & request_changes checks
    await submitterPage.getByLabel("Title *").fill(rejectedTitle);
    await submitterPage.getByLabel("Category *").fill("Workshop");
    await submitterPage.getByRole("button", { name: "Submit for review" }).click();
    await expect(submitterPage.getByText(rejectedTitle)).toBeVisible();

    await submitterPage.getByLabel("Title *").fill(changesTitle);
    await submitterPage.getByLabel("Category *").fill("Meetup");
    await submitterPage.getByRole("button", { name: "Submit for review" }).click();
    await expect(submitterPage.getByText(changesTitle)).toBeVisible();

    // 2. Unrelated regular user cannot see submitter's submissions or admin queue
    await registerUser(otherPage, "other");
    await otherPage.goto("/submit");
    await expect(otherPage.getByText(uniqueTitle)).toHaveCount(0);
    const adminQueueStatus = await otherPage.evaluate(async (url) => {
      const res = await fetch(`${url}/submissions`, { credentials: "include" });
      return res.status;
    }, apiBaseUrl);
    expect(adminQueueStatus).toBe(403);

    // 3. Admin signs in, views queue, approves / rejects / requests changes
    await adminPage.goto("/join");
    await adminPage.locator("input[type='email']").fill(adminEmail!);
    await adminPage.locator("input[type='password']").fill(adminPassword!);
    await adminPage.getByRole("button", { name: "Sign in" }).click();
    await expect(adminPage).toHaveURL(/\/profile$/, { timeout: 15_000 });
    await adminPage.goto("/overview");
    await expect(adminPage.getByRole("heading", { name: "Admin Ops Overview" })).toBeVisible();
    await expect(adminPage.getByText(uniqueTitle)).toBeVisible();

    // Approve uniqueTitle
    const approveItem = adminPage.locator("li").filter({ hasText: uniqueTitle });
    await approveItem.getByRole("button", { name: "Approve" }).click();
    await expect(approveItem).toHaveCount(0, { timeout: 10_000 });

    // Reject rejectedTitle
    const rejectItem = adminPage.locator("li").filter({ hasText: rejectedTitle });
    await rejectItem.getByRole("button", { name: "Reject" }).click();
    await expect(rejectItem).toHaveCount(0, { timeout: 10_000 });

    // Request changes on changesTitle
    const changesItem = adminPage.locator("li").filter({ hasText: changesTitle });
    await changesItem.getByRole("button", { name: "Request changes" }).click();
    await expect(changesItem).toHaveCount(0, { timeout: 10_000 });

    // 4. Approved event now appears in /discover
    await otherPage.goto(`/discover?search=${encodeURIComponent(uniqueTitle)}`);
    await expect(otherPage.getByRole("heading", { name: uniqueTitle })).toBeVisible({ timeout: 10_000 });

    // 5. Submitter sees approved / rejected / changes_requested statuses & feedback
    await submitterPage.reload();
    await expect(submitterPage.getByText("approved", { exact: true }).first()).toBeVisible();
    await expect(submitterPage.getByText("rejected", { exact: true }).first()).toBeVisible();
    await expect(submitterPage.getByText("changes requested", { exact: true }).first()).toBeVisible();
    await expect(submitterPage.getByRole("link", { name: /View published event/i })).toBeVisible();
  } finally {
    await submitterContext.close();
    await otherContext.close();
    await adminContext.close();
  }
});
