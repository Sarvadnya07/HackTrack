// ─────────────────────────────────────────────────────────────
// HackTrack — Central Config
// Reads all environment variables with validation guards
// ─────────────────────────────────────────────────────────────

const readPublicEnv = (value: string | undefined, key: string, fallback: string): string => {
  if (!value) {
    if (process.env.NODE_ENV === "development") {
      console.warn(`[HackTrack Config] Missing env var: ${key}. Using fallback.`);
    }
    return fallback;
  }
  return value;
};

export const config = {
  api: {
    baseUrl: readPublicEnv(process.env.NEXT_PUBLIC_API_URL, "NEXT_PUBLIC_API_URL", "http://localhost:8000"),
    wsUrl: readPublicEnv(process.env.NEXT_PUBLIC_WS_URL, "NEXT_PUBLIC_WS_URL", "ws://localhost:8000"),
    timeout: 10_000,
  },
  app: {
    name: "HackTrack",
    tagline: "AI-Powered Developer Operating System",
    version: "1.0.0",
    analyticsKey: process.env.NEXT_PUBLIC_ANALYTICS_KEY ?? "",
  },
  features: {
    // Enable real WebSocket or fall back to mock data simulation
    useRealWebSocket: process.env.NEXT_PUBLIC_USE_REAL_WS === "true",
    // Enable real AI chat or fall back to local mock responses
    useRealAIChat: process.env.NEXT_PUBLIC_USE_REAL_AI === "true",
  },
  pagination: {
    defaultLimit: 20,
    maxLimit: 100,
  },
  map: {
    styleUrl: readPublicEnv(
      process.env.NEXT_PUBLIC_MAP_STYLE_URL,
      "NEXT_PUBLIC_MAP_STYLE_URL",
      "https://tiles.openfreemap.org/styles/liberty"
    ),
    attribution:
      '&copy; <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> &copy; ' +
      '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    resultCap: Number(process.env.NEXT_PUBLIC_MAP_RESULT_CAP ?? "200"),
  },
} as const;

export type Config = typeof config;
