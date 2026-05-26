// ─────────────────────────────────────────────────────────────
// HackTrack — Central Config
// Reads all environment variables with validation guards
// ─────────────────────────────────────────────────────────────

const getEnv = (key: string, fallback?: string): string => {
  const value = process.env[key] ?? fallback;
  if (!value) {
    if (process.env.NODE_ENV === "development") {
      console.warn(`[HackTrack Config] Missing env var: ${key}. Using fallback.`);
    }
    return fallback ?? "";
  }
  return value;
};

export const config = {
  api: {
    baseUrl: getEnv("NEXT_PUBLIC_API_URL", "http://localhost:8000"),
    wsUrl: getEnv("NEXT_PUBLIC_WS_URL", "ws://localhost:8000"),
    timeout: 10_000,
  },
  app: {
    name: "HackTrack",
    tagline: "AI-Powered Developer Operating System",
    version: "1.0.0",
    analyticsKey: getEnv("NEXT_PUBLIC_ANALYTICS_KEY", ""),
  },
  features: {
    // Enable real WebSocket or fall back to mock data simulation
    useRealWebSocket: getEnv("NEXT_PUBLIC_USE_REAL_WS", "false") === "true",
    // Enable real AI chat or fall back to local mock responses
    useRealAIChat: getEnv("NEXT_PUBLIC_USE_REAL_AI", "false") === "true",
  },
  pagination: {
    defaultLimit: 20,
    maxLimit: 100,
  },
} as const;

export type Config = typeof config;
