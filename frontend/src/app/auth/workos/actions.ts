"use server";

import { signOut, withAuth } from "@workos-inc/authkit-nextjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getWorkosAuthConfiguration } from "@/lib/auth/workos-config";
import { requestLegacyBackend } from "@/lib/auth/backend-exchange";

const LINK_INTENT_COOKIE = "hacktrack_workos_link";

export async function signOutOfWorkos() {
  const configuration = getWorkosAuthConfiguration();
  if (!configuration.enabled || !configuration.ready) {
    redirect("/join");
  }

  await signOut({ returnTo: "/join" });
}

export async function startWorkosLink() {
  const configuration = getWorkosAuthConfiguration();
  if (!configuration.enabled || !configuration.ready) {
    redirect("/join");
  }

  const cookieStore = await cookies();
  const session = cookieStore.get("hacktrack_session")?.value;
  const csrf = cookieStore.get("hacktrack_csrf")?.value;
  if (!session || !csrf) {
    redirect("/join");
  }

  let reply;
  try {
    reply = await requestLegacyBackend(
      "/auth/workos/link/start",
      `hacktrack_session=${session}; hacktrack_csrf=${csrf}`,
      csrf,
    );
  } catch {
    redirect("/profile?workos=link-unavailable");
  }

  if (reply.status === 401) {
    redirect("/profile?workos=link-reauth");
  }
  const intent = reply.data && typeof reply.data.intent === "string" ? reply.data.intent : null;
  if (reply.status !== 200 || !intent) {
    redirect("/profile?workos=link-unavailable");
  }

  cookieStore.set(LINK_INTENT_COOKIE, intent, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 300,
  });
  redirect("/sign-in");
}

export async function signOutEverywhere(
  _previousState: { ok: boolean; message?: string } | null,
  _formData: FormData,
): Promise<{ ok: boolean; message?: string } | null> {
  const configuration = getWorkosAuthConfiguration();
  const cookieStore = await cookies();
  const session = cookieStore.get("hacktrack_session")?.value;
  const csrf = cookieStore.get("hacktrack_csrf")?.value;

  if (session) {
    try {
      const cookieHeader = csrf
        ? `hacktrack_session=${session}; hacktrack_csrf=${csrf}`
        : `hacktrack_session=${session}`;
      const reply = await requestLegacyBackend("/auth/logout", cookieHeader, csrf);
      if (!reply || (reply.status >= 400 && reply.status !== 401)) {
        return { ok: false, message: "Sign out is temporarily unavailable. Try again." };
      }
    } catch {
      return { ok: false, message: "Sign out is temporarily unavailable. Try again." };
    }
  }

  cookieStore.delete("hacktrack_session");
  cookieStore.delete("hacktrack_csrf");
  cookieStore.delete(LINK_INTENT_COOKIE);

  if (configuration.enabled && configuration.ready) {
    try {
      const { user } = await withAuth();
      if (user) {
        await signOut({ returnTo: "/join" });
      }
    } catch {
      // If AuthKit session state cannot be read, fall through to local sign-out.
    }
  }

  return { ok: true };
}
