"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import PortalLayout from "@/components/PortalLayout";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAppStore } from "@/store/useAppStore";
import { authApi } from "@/services/api";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const isPublicRoute = pathname === "/discover" || pathname.startsWith("/events/");
  const isLoggedIn = useAppStore((state) => state.isLoggedIn);
  const isAuthLoading = useAppStore((state) => state.isAuthLoading);
  const setUser = useAppStore((state) => state.setUser);
  const setAuthLoading = useAppStore((state) => state.setAuthLoading);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);

  const loadSession = useCallback(() => {
    let mounted = true;
    setSessionUnavailable(false);
    // Keep an already signed-in page mounted while the session is revalidated.
    if (!useAppStore.getState().isLoggedIn) setAuthLoading(true);
    authApi.session().then(
      (user) => {
        if (!mounted) return;
        setUser(user);
      },
      (cause: { status?: number }) => {
        if (!mounted) return;
        const status = cause?.status;
        if (!status || status === 429 || status >= 500) {
          // A dependency outage is not proof that the session is invalid.
          setSessionUnavailable(true);
          return;
        }
        setUser(null);
      },
    ).finally(() => {
      if (mounted) setAuthLoading(false);
    });
    return () => { mounted = false; };
  }, [setUser, setAuthLoading]);

  useEffect(() => loadSession(), [loadSession]);

  useEffect(() => {
    if (!isPublicRoute && !isAuthLoading && !isLoggedIn && !sessionUnavailable) router.replace("/join");
  }, [isPublicRoute, isAuthLoading, isLoggedIn, sessionUnavailable, router]);

  if (isPublicRoute && !isLoggedIn) {
    return (
      <div className="min-h-screen flex flex-col bg-[#070a13]">
        <Navbar />
        <main className="flex-1 w-full relative">{children}</main>
        <Footer />
      </div>
    );
  }
  if (isAuthLoading) {
    return <div className="min-h-screen bg-[#070a13]" role="status" aria-label="Checking session" />;
  }
  if (sessionUnavailable) {
    return (
      <div className="min-h-screen bg-[#070a13] text-slate-200 flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-white/10 bg-[#090f1d] p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-white">Authentication temporarily unavailable</h1>
          <p className="text-sm text-slate-400">We could not verify your session. You were not signed out.</p>
          <button
            type="button"
            onClick={() => loadSession()}
            className="px-4 py-2 rounded-lg border border-brand-blue/40 text-brand-blue text-xs font-bold uppercase tracking-wider"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }
  if (!isLoggedIn) return null;

  return <PortalLayout>{children}</PortalLayout>;
}
