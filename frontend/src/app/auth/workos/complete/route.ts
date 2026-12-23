import { withAuth } from "@workos-inc/authkit-nextjs";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getSanitizedReturnTo } from "@/lib/auth/workos-config";
import { completeWorkosLink, resolveWorkosAccount } from "@/lib/auth/backend-exchange";

export const dynamic = "force-dynamic";

const LINK_INTENT_COOKIE = "hacktrack_workos_link";

function redirectTo(request: NextRequest, path: string, clearLinkCookie: boolean): NextResponse {
  const response = NextResponse.redirect(new URL(path, request.url));
  response.headers.set("Cache-Control", "no-store");
  if (clearLinkCookie) {
    response.cookies.set(LINK_INTENT_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}

function errorRedirect(
  request: NextRequest,
  status: string,
  returnTo: string | null,
  clearLinkCookie: boolean,
): NextResponse {
  const params = new URLSearchParams({ status });
  if (returnTo) params.set("returnTo", returnTo);
  return redirectTo(request, `/auth/workos/connected?${params.toString()}`, clearLinkCookie);
}

export async function GET(request: NextRequest) {
  const { user, accessToken } = await withAuth();
  if (!user || !accessToken) {
    return redirectTo(request, "/join", false);
  }

  const returnTo = getSanitizedReturnTo(request.nextUrl.searchParams.get("returnTo"));
  const cookieStore = await cookies();
  const linkIntent = cookieStore.get(LINK_INTENT_COOKIE)?.value;

  if (linkIntent) {
    const result = await completeWorkosLink(accessToken, linkIntent);
    if (result.kind === "linked") {
      return redirectTo(request, "/profile?workos=linked", true);
    }
    if (result.kind === "inactive") {
      return errorRedirect(request, "inactive", returnTo, true);
    }
    if (result.kind === "error") {
      return errorRedirect(request, "unavailable", returnTo, false);
    }
    return errorRedirect(request, "link_failed", returnTo, true);
  }

  const result = await resolveWorkosAccount(accessToken);
  if (result.kind === "authenticated") {
    if (result.newAccount) {
      return redirectTo(request, "/profile?workos=welcome", false);
    }
    return redirectTo(request, returnTo ?? "/profile", false);
  }
  if (result.kind === "link_required") {
    return errorRedirect(request, "link_required", returnTo, false);
  }
  if (result.kind === "onboarding") {
    return errorRedirect(request, `onboarding_${result.code}`, returnTo, false);
  }
  if (result.kind === "invalid") {
    return errorRedirect(request, "invalid", returnTo, false);
  }
  if (result.kind === "inactive") {
    return errorRedirect(request, "inactive", returnTo, false);
  }
  return errorRedirect(request, "unavailable", returnTo, false);
}
