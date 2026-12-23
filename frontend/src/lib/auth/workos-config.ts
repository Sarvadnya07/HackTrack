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
