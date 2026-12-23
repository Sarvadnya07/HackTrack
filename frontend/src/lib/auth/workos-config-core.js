const STAGING_CALLBACK_URI = "http://localhost:3000/callback";

function evaluateWorkosConfiguration(environment) {
  const enabled = environment.WORKOS_AUTH_ENABLED?.trim().toLowerCase() === "true";

  if (!enabled) {
    return { enabled: false, ready: false, error: null };
  }

  if (environment.WORKOS_API_KEY?.trim()) {
    return {
      enabled: true,
      ready: false,
      error: "Keyless AuthKit requires WORKOS_API_KEY to be absent or empty.",
    };
  }

  const clientId = environment.WORKOS_CLIENT_ID?.trim();
  if (!clientId || !/^client_[A-Za-z0-9]+$/.test(clientId)) {
    return {
      enabled: true,
      ready: false,
      error: "Set WORKOS_CLIENT_ID to the verified WorkOS Staging client ID.",
    };
  }

  const cookiePassword = environment.WORKOS_COOKIE_PASSWORD;
  if (!cookiePassword || cookiePassword.length < 32) {
    return {
      enabled: true,
      ready: false,
      error: "Set WORKOS_COOKIE_PASSWORD to a strong value of at least 32 characters.",
    };
  }

  const redirectUri = environment.NEXT_PUBLIC_WORKOS_REDIRECT_URI;
  if (redirectUri !== STAGING_CALLBACK_URI) {
    return {
      enabled: true,
      ready: false,
      error: `Set NEXT_PUBLIC_WORKOS_REDIRECT_URI to the registered Staging callback ${STAGING_CALLBACK_URI}.`,
    };
  }

  return {
    enabled: true,
    ready: true,
    error: null,
    clientId,
    cookiePassword,
    redirectUri,
  };
}

function sanitizeReturnTo(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (/[\\\r\n\0]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed, "https://hacktrack.invalid");
    if (parsed.origin !== "https://hacktrack.invalid") return null;
    if (!parsed.pathname.startsWith("/")) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

module.exports = { STAGING_CALLBACK_URI, evaluateWorkosConfiguration, sanitizeReturnTo };
