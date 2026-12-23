import { getSignUpUrl } from "@workos-inc/authkit-nextjs";
import { NextRequest, NextResponse } from "next/server";
import { getWorkosAuthConfiguration } from "@/lib/auth/workos-config";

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
    return NextResponse.redirect(await getSignUpUrl());
  } catch {
    return new Response("WorkOS could not start sign-up. Check the local Staging configuration and try again.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
