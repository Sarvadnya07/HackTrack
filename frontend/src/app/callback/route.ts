import { handleAuth } from "@workos-inc/authkit-nextjs";
import { NextRequest, NextResponse } from "next/server";
import { getWorkosAuthConfiguration } from "@/lib/auth/workos-config";

const handleWorkosCallback = handleAuth({
  returnPathname: "/auth/workos/connected",
  onError: () => new Response("WorkOS callback could not be validated. Start sign-in again.", {
    status: 400,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  }),
});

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

  return handleWorkosCallback(request);
}
