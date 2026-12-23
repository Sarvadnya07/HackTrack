import "server-only";

import core from "./workos-config-core.js";

export function getWorkosAuthStatus() {
  const result = core.evaluateWorkosConfiguration(process.env);
  return {
    enabled: result.enabled,
    ready: result.ready,
    error: result.error,
  };
}

export function getWorkosAuthConfiguration() {
  return core.evaluateWorkosConfiguration(process.env);
}

/** Return a safe same-origin relative redirect path, or null. */
export function getSanitizedReturnTo(value: unknown): string | null {
  return core.sanitizeReturnTo(
    Array.isArray(value) ? value[0] : typeof value === "string" ? value : null,
  );
}
