import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { getWorkosAuthConfiguration } from "@/lib/auth/workos-config";

// ─── Fixed server-only backend base URL ───────────────────────────
const BACKEND_BASE_URL = (process.env.BACKEND_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

const HOP_BY_HOP_HEADERS = new Set([
  "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
  "te", "trailers", "transfer-encoding", "upgrade", "content-length",
]);

const STRIPPED_CLIENT_HEADERS = new Set([
  "cookie", "authorization", "host",
]);

const LEGACY_COOKIE_NAMES = new Set(["hacktrack_session", "hacktrack_csrf"]);

function isAllowedHeader(name: string): boolean {
  const lower = name.toLowerCase();
  if (HOP_BY_HOP_HEADERS.has(lower)) return false;
  if (STRIPPED_CLIENT_HEADERS.has(lower)) return false;
  if (lower.startsWith("workos-") || lower.startsWith("x-workos-")) return false;
  return true;
}

function extractLegacyCookies(cookieHeader: string | null): string {
  if (!cookieHeader) return "";
  return cookieHeader
    .split(";")
    .map((c) => c.trim())
    .filter((c) => {
      const eq = c.indexOf("=");
      if (eq === -1) return false;
      return LEGACY_COOKIE_NAMES.has(c.slice(0, eq));
    })
    .join("; ");
}

function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    if (trimmed.slice(0, eq) === name) {
      return trimmed.slice(eq + 1);
    }
  }
  return null;
}

function getTrustedOrigins(): Set<string> {
  const origins = new Set<string>();
  const configuredValues = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    ...(process.env.ALLOWED_ORIGINS ?? "").split(","),
  ];
  for (const raw of configuredValues) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || (process.env.NODE_ENV !== "production" && parsed.protocol === "http:")) {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed env entries; never fall back to untrusted request headers.
    }
  }
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }
  return origins;
}

function buildBackendUrl(pathSegments: string[], searchParams: URLSearchParams): string {
  if (!pathSegments.length) {
    throw new Error("Empty backend path");
  }
  const encodedSegments = pathSegments.map((segment) => {
    if (
      !segment ||
      segment === "." ||
      segment === ".." ||
      segment.includes("/") ||
      segment.includes("\\") ||
      segment.includes("\0")
    ) {
      throw new Error("Invalid backend path segment");
    }
    return encodeURIComponent(segment);
  });
  const path = encodedSegments.join("/");
  if (path.startsWith("http:") || path.startsWith("https:")) {
    throw new Error("Invalid backend path");
  }
  const qs = searchParams.toString();
  return `${BACKEND_BASE_URL}/${path}${qs ? `?${qs}` : ""}`;
}

async function getWorkosBearerToken(): Promise<string | null> {
  const workosConfig = getWorkosAuthConfiguration();
  if (!workosConfig.enabled || !workosConfig.ready) {
    return null;
  }
  try {
    const authInfo = await withAuth();
    return authInfo.accessToken ?? null;
  } catch {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params);
}

export async function OPTIONS(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params);
}

async function proxyRequest(
  request: NextRequest,
  params: Promise<{ path: string[] }>
): Promise<NextResponse> {
  const method = request.method.toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return NextResponse.json({ detail: "Method not allowed" }, { status: 405 });
  }

  // 1. Validate path and construct fixed-origin backend URL.
  const { searchParams } = new URL(request.url);
  let backendUrl: string;
  try {
    const { path } = await params;
    backendUrl = buildBackendUrl(path, searchParams);
  } catch {
    return NextResponse.json({ detail: "Invalid backend path" }, { status: 400 });
  }

  // 2. Acquire WorkOS bearer token only when WorkOS is explicitly enabled and ready.
  const workosToken = await getWorkosBearerToken();

  // 3. Enforce Origin and CSRF validation on unsafe methods.
  const isUnsafe = method !== "GET" && method !== "OPTIONS";
  if (isUnsafe) {
    const requestOrigin = request.headers.get("origin");
    if (!requestOrigin || requestOrigin === "null") {
      return NextResponse.json({ detail: "Origin header is required" }, { status: 403 });
    }
    try {
      const parsed = new URL(requestOrigin);
      const trustedOrigins = getTrustedOrigins();
      if (!trustedOrigins.has(parsed.origin)) {
        return NextResponse.json({ detail: "Invalid Origin" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ detail: "Invalid Origin" }, { status: 403 });
    }

    if (!workosToken) {
      const csrfHeader = request.headers.get("x-csrf-token");
      const csrfCookie = extractCookieValue(request.headers.get("cookie"), "hacktrack_csrf");
      if (!csrfHeader || !csrfCookie || csrfHeader !== csrfCookie) {
        return NextResponse.json({ detail: "CSRF validation failed" }, { status: 403 });
      }
    }
  }

  // 4. Build safe forwarded headers.
  const headers: Record<string, string> = {};
  for (const [key, value] of request.headers.entries()) {
    if (!isAllowedHeader(key)) continue;
    headers[key] = value;
  }

  const cookieHeader = request.headers.get("cookie");
  const legacyCookies = extractLegacyCookies(cookieHeader);
  if (legacyCookies) {
    headers["cookie"] = legacyCookies;
  }

  if (workosToken) {
    headers["authorization"] = `Bearer ${workosToken}`;
  }

  if (isUnsafe) {
    const csrfToken = request.headers.get("x-csrf-token");
    if (csrfToken) {
      headers["x-csrf-token"] = csrfToken;
    }
  }

  let body: ArrayBuffer | undefined;
  if (isUnsafe) {
    body = await request.arrayBuffer();
  }

  try {
    const upstreamResponse = await fetch(backendUrl, {
      method,
      headers,
      body,
      redirect: "manual",
    });

    const responseHeaders = new Headers();
    for (const [key, value] of upstreamResponse.headers.entries()) {
      const lower = key.toLowerCase();
      if (HOP_BY_HOP_HEADERS.has(lower)) continue;
      if (lower === "set-cookie") continue;
      if (lower.startsWith("x-workos-")) continue;
      responseHeaders.set(key, value);
    }

    responseHeaders.set("Cache-Control", "no-store");
    const requestId = upstreamResponse.headers.get("x-request-id");
    if (requestId) {
      responseHeaders.set("X-Request-ID", requestId);
    }

    const isNullBodyStatus = upstreamResponse.status === 204 || upstreamResponse.status === 205 || upstreamResponse.status === 304;
    const bodyContent = isNullBodyStatus ? null : await upstreamResponse.arrayBuffer();

    return new NextResponse(bodyContent, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { detail: "Backend temporarily unavailable" },
      {
        status: 503,
        headers: { "Retry-After": "5", "Cache-Control": "no-store" },
      }
    );
  }
}
