import { authkitProxy } from "@workos-inc/authkit-nextjs";
import { NextRequest, NextResponse, type NextFetchEvent } from "next/server";
import { getWorkosAuthConfiguration } from "@/lib/auth/workos-config";

const runAuthkitProxy = authkitProxy();

export function proxy(request: NextRequest, event: NextFetchEvent) {
  const configuration = getWorkosAuthConfiguration();
  if (!configuration.enabled || !configuration.ready) {
    return NextResponse.next();
  }

  // The SDK owns session refresh and its internal headers. No session data is copied here.
  return runAuthkitProxy(request, event);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)",
  ],
};
