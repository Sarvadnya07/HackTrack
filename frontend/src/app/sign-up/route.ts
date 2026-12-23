import { getSignUpUrl } from "@workos-inc/authkit-nextjs";
import { NextRequest, NextResponse } from "next/server";
import { getSanitizedReturnTo, getWorkosAuthConfiguration } from "@/lib/auth/workos-config";

export async function GET(request: NextRequest) {
  const configuration = getWorkosAuthConfiguration();

  if (!configuration.enabled) {
    return NextResponse.redirect(new URL("/join", request.url));
  }

  if (!configuration.ready) {
    return new Response(configuration.error ?? "WorkOS authentication is not configured.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  try {
    const returnTo = getSanitizedReturnTo(request.nextUrl.searchParams.get("returnTo"));
    const connectedPath = returnTo
      ? `/auth/workos/complete?returnTo=${encodeURIComponent(returnTo)}`
      : "/auth/workos/complete";
    return NextResponse.redirect(await getSignUpUrl({ returnTo: connectedPath }));
  } catch {
    return new Response("WorkOS could not start sign-up. Check the local Staging configuration and try again.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
