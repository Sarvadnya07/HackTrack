import "server-only";

// Server-only exchange between the Next.js AuthKit session and FastAPI.
// Raw WorkOS tokens stay on the server and are never returned to the browser.

const DEFAULT_ORIGIN = "http://localhost:3000";

export function getBackendBaseUrl(): string {
  return (process.env.BACKEND_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");
}

export function getAppOrigin(): string {
  const configured = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_ORIGIN;
  return configured.replace(/\/+$/, "");
}

export type WorkOSCompletionResult =
  | { kind: "authenticated"; newAccount: boolean }
  | { kind: "linked" }
  | { kind: "link_required"; message: string }
  | { kind: "onboarding"; code: string; message: string }
  | { kind: "invalid"; message: string }
  | { kind: "inactive"; message: string }
  | { kind: "error"; message: string };

type BackendReply = { status: number; data: Record<string, unknown> | null };

async function backendPost(
  path: string,
  accessToken: string,
  body?: Record<string, unknown>,
): Promise<BackendReply> {
  const response = await fetch(`${getBackendBaseUrl()}${path}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      Origin: getAppOrigin(),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
  });
  let data: Record<string, unknown> | null = null;
  try {
    const parsed = await response.json();
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

function messageOf(data: Record<string, unknown> | null, fallback: string): string {
  return data && typeof data.detail === "string" ? data.detail : fallback;
}

function codeOf(data: Record<string, unknown> | null): string {
  return data && typeof data.code === "string" ? data.code : "";
}

export async function resolveWorkosAccount(accessToken: string): Promise<WorkOSCompletionResult> {
  let reply: BackendReply;
  try {
    reply = await backendPost("/auth/workos/resolve", accessToken);
  } catch {
    return { kind: "error", message: "HackTrack authentication is temporarily unavailable. Try again shortly." };
  }
  const { status, data } = reply;
  if (status === 200) {
    return { kind: "authenticated", newAccount: Boolean(data?.new_account) };
  }
  const code = codeOf(data);
  if (status === 409 && code === "workos_link_required") {
    return {
      kind: "link_required",
      message:
        "An existing HackTrack account uses this email. Sign in with your current HackTrack credentials and link your WorkOS identity securely.",
    };
  }
  if (status === 422) {
    return {
      kind: "onboarding",
      code: code || "workos_onboarding_required",
      message: messageOf(data, "More information is required before your HackTrack account can be created."),
    };
  }
  if (status === 401) {
    return { kind: "invalid", message: "Your WorkOS session could not be verified. Start sign-in again." };
  }
  if (status === 403) {
    return { kind: "inactive", message: messageOf(data, "This HackTrack account is inactive or unavailable.") };
  }
  return { kind: "error", message: messageOf(data, "HackTrack authentication is temporarily unavailable. Try again shortly.") };
}

export async function completeWorkosLink(
  accessToken: string,
  intent: string,
): Promise<WorkOSCompletionResult> {
  let reply: BackendReply;
  try {
    reply = await backendPost("/auth/workos/link/complete", accessToken, { intent });
  } catch {
    return { kind: "error", message: "HackTrack authentication is temporarily unavailable. Try again shortly." };
  }
  const { status, data } = reply;
  if (status === 200) return { kind: "linked" };
  const code = codeOf(data);
  if (status === 401) {
    return {
      kind: "onboarding",
      code: code || "linking_invalid_intent",
      message: messageOf(data, "This linking request expired. Sign in with your HackTrack password again and retry linking."),
    };
  }
  if (status === 403) {
    return { kind: "inactive", message: messageOf(data, "This HackTrack account cannot be linked right now.") };
  }
  if (status === 503) {
    return { kind: "error", message: messageOf(data, "Linking is temporarily unavailable. Try again shortly.") };
  }
  return { kind: "error", message: messageOf(data, "Your WorkOS identity could not be linked. Try again.") };
}

/** Server-side request that forwards only the legacy session cookies. */
export async function requestLegacyBackend(
  path: string,
  cookieHeader: string,
  csrfToken?: string,
): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    Cookie: cookieHeader,
    Origin: getAppOrigin(),
  };
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${getBackendBaseUrl()}${path}`, {
    method: "POST",
    headers,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
  });
  let data: Record<string, unknown> | null = null;
  try {
    const parsed = await response.json();
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    data = null;
  }
  return { status: response.status, data };
}
