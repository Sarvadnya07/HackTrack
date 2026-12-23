import { defineConfig, devices } from "@playwright/test";

const frontendBaseUrl = process.env.PLAYWRIGHT_FRONTEND_URL ?? "http://localhost:3000";
const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:18000";
const frontendPort = new URL(frontendBaseUrl).port || "3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    ...devices["Desktop Chrome"],
    baseURL: frontendBaseUrl,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run dev -- --hostname localhost --port ${frontendPort}`,
    url: `${frontendBaseUrl}/join`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { ...process.env, NEXT_PUBLIC_API_URL: apiBaseUrl },
  },
  globalSetup: "./e2e/global-setup.ts",
});
