"use client";

import Link from "next/link";
import { Terminal } from "lucide-react";
import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  const showFooter = pathname === "/" || pathname === "/discover" || pathname === "/profile";
  if (!showFooter) return null;

  const footerLinks = [
    { name: "About Us", href: "/about" },
    { name: "API Docs", href: "/docs" },
    { name: "Privacy Policy", href: "/privacy" },
    { name: "Terms of Service", href: "/terms" },
    { name: "Support", href: "/support" }
  ];

  return (
    <footer className="border-t border-white/5 bg-[#04060c] py-12 text-slate-500">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8">
          
          {/* Logo and Tagline (matching Image 5 left side!) */}
          <div className="space-y-3.5">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white/5 text-slate-400 group-hover:text-brand-blue group-hover:bg-white/10 transition-all duration-300">
                <Terminal className="h-3.5 w-3.5" />
              </div>
              <span className="font-bold tracking-tight text-slate-300 group-hover:text-white transition-colors duration-300">
                HackTrack
              </span>
            </Link>
            <p className="text-xs max-w-xs font-light text-slate-500 tracking-wide leading-relaxed">
              © 2024 HackTrack Pune. Developer-Centric Opportunity Platform.
            </p>
          </div>

          {/* Footer Grid Columns: Platform & Legal (matching Image 5 right side!) */}
          <div className="grid grid-cols-2 gap-12 sm:gap-16">
            
            {/* Column 1: Platform */}
            <div className="space-y-3">
              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Platform</h5>
              <div className="flex flex-col gap-2">
                <Link href="/about" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">About Us</Link>
                <Link href="/docs" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">API Docs</Link>
                <Link href="/support" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">Support</Link>
              </div>
            </div>

            {/* Column 2: Legal */}
            <div className="space-y-3">
              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Legal</h5>
              <div className="flex flex-col gap-2">
                <Link href="/privacy" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">Privacy Policy</Link>
                <Link href="/terms" className="text-xs text-slate-500 hover:text-brand-blue transition-colors">Terms of Service</Link>
              </div>
            </div>

          </div>

        </div>
      </div>
    </footer>
  );
}
