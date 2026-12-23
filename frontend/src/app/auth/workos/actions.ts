"use server";

import { signOut } from "@workos-inc/authkit-nextjs";
import { redirect } from "next/navigation";
import { getWorkosAuthConfiguration } from "@/lib/auth/workos-config";

export async function signOutOfWorkos() {
  const configuration = getWorkosAuthConfiguration();
  if (!configuration.enabled || !configuration.ready) {
    redirect("/join");
  }

  await signOut();
}
