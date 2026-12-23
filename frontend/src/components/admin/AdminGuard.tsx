"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { authApi } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";

const ADMIN_ROLES = new Set(["admin", "super_admin"]);

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const setUser = useAppStore((state) => state.setUser);
  const [state, setState] = useState<"loading" | "allowed" | "forbidden" | "unavailable">("loading");

  const checkAccess = useCallback(() => {
    let active = true;
    setState("loading");
    authApi.session().then(
      (user) => {
        if (!active) return;
        setUser(user);
        setState(ADMIN_ROLES.has(user.role) ? "allowed" : "forbidden");
      },
      (cause: { status?: number }) => {
        if (!active) return;
        if (cause?.status === 401) {
          setUser(null);
          router.replace("/join");
          return;
        }
        if (cause?.status === 403) {
          setState("forbidden");
          return;
        }
        setState("unavailable");
      },
    );
    return () => { active = false; };
  }, [router, setUser]);

  useEffect(() => checkAccess(), [checkAccess]);

  if (state === "loading") {
    return <div className="min-h-screen bg-[#0B1020]" role="status" aria-label="Checking administrator access" />;
  }
  if (state === "allowed") return <>{children}</>;
  if (state === "forbidden") {
    return (
      <div className="min-h-screen bg-[#0B1020] text-slate-200 flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-white/10 bg-[#090f1d] p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-white">Access denied</h1>
          <p className="text-sm text-slate-400">The administration console requires an administrator account.</p>
          <Link href="/dashboard" className="inline-block text-sm font-semibold text-brand-blue">Return to dashboard</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-[#0B1020] text-slate-200 flex items-center justify-center p-6">
      <div className="max-w-md rounded-2xl border border-white/10 bg-[#090f1d] p-6 text-center space-y-3">
        <h1 className="text-lg font-bold text-white">Administration temporarily unavailable</h1>
        <p className="text-sm text-slate-400">We could not verify administrator access. Try again shortly.</p>
        <button type="button" onClick={() => checkAccess()} className="px-4 py-2 rounded-lg border border-brand-blue/40 text-brand-blue text-xs font-bold uppercase">
          Retry
        </button>
      </div>
    </div>
  );
}
