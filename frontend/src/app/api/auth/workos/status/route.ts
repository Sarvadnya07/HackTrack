import { NextResponse } from "next/server";
import { getWorkosAuthStatus } from "@/lib/auth/workos-config";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getWorkosAuthStatus(), {
    headers: { "Cache-Control": "no-store" },
  });
}
