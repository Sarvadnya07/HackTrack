"use client";

import Link from "next/link";
import { Terminal } from "lucide-react";
import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname() ?? "";
  const showFooter = pathname === "/" || pathname === "/join" || pathname === "/discover" || pathname.startsWith("/events/");
  if (!showFooter) return null;

  return (
    <footer className="border-t border-white/5 bg-[#04060c] py-12 text-slate-500">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8">
          <div className="space-y-3.5">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white/5 text-slate-400 group-hover:text-brand-blue group-hover:bg-white/10 transition-all duration-300">
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <span className="font-bold tracking-tight text-slate-300 group-hover:text-white transition-colors duration-300">
                HackTrack
              </span>
            </Link>
            <p className="text-xs max-w-xs font-light text-slate-500 tracking-wide leading-relaxed">
              © 2026 HackTrack. Developer opportunity discovery.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-12 sm:gap-16">
            <div className="space-y-3">
              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Explore</h5>
              <div className="flex flex-col gap-2">
                <Link href="/discover" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">Discover events</Link>
                <Link href="/join" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">Sign in</Link>
              </div>
            </div>
            <div className="space-y-3">
              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Account</h5>
              <div className="flex flex-col gap-2">
                <Link href="/join?action=get-started" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">Create account</Link>
                <Link href="/profile" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">Your profile</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
