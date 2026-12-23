import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3101";

export default defineConfig({
  testDir: "./e2e-authkit",
  testMatch: "disabled.spec.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: { ...devices["Desktop Chrome"], baseURL },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --hostname localhost --port 3101",
    url: `${baseURL}/join`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { ...process.env, WORKOS_AUTH_ENABLED: "false" },
  },
});
