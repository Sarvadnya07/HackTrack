import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_AUTHKIT_URL ?? "http://localhost:3000";
const port = new URL(baseURL).port || "3000";

export default defineConfig({
  testDir: "./e2e-authkit",
  testMatch: "authkit.spec.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
  },
  webServer: {
    command: `node node_modules/next/dist/bin/next dev --hostname localhost --port ${port}`,
    url: `${baseURL}/join`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { ...process.env, WORKOS_AUTH_ENABLED: "true" },
  },
});
