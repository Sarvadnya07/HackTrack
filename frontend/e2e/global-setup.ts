import type { FullConfig } from "@playwright/test";

export default async function globalSetup(config: FullConfig) {
  if (process.env.HACKTRACK_E2E_ISOLATED_SERVICES !== "1") {
    throw new Error("Set HACKTRACK_E2E_ISOLATED_SERVICES=1 only after starting isolated test services.");
  }
  const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:18000";
  const frontendBaseUrl = process.env.PLAYWRIGHT_FRONTEND_URL ?? "http://localhost:3000";
  const isLoopback = (value: string) => {
    const url = new URL(value);
    return url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  };
  if (!isLoopback(apiBaseUrl) || !isLoopback(frontendBaseUrl)) {
    throw new Error("Playwright auth tests are restricted to HTTP loopback services.");
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/health/ready`);
  } catch {
    throw new Error("The isolated HackTrack test backend must be running before Playwright tests.");
  }
  if (!response.ok) {
    throw new Error(`The isolated HackTrack test backend returned HTTP ${response.status}.`);
  }
  const liveResponse = await fetch(`${apiBaseUrl}/health/live`);
  if (!liveResponse.ok) {
    throw new Error(`The isolated HackTrack test backend liveness returned HTTP ${liveResponse.status}.`);
  }
  const health = (await liveResponse.json()) as { environment?: string };
  if (health.environment !== "development") {
    throw new Error("Playwright auth tests require the isolated development test backend.");
  }
  if (!config.projects.length) {
    throw new Error("Playwright has no browser project configured.");
  }
}
