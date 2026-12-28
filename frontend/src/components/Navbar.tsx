"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Terminal, Menu, X, Search } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Navbar() {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");

  // Show the public navbar on public discovery routes as well as home and join.
  const showNavbar = pathname === "/" || pathname === "/join" || pathname === "/discover" || pathname.startsWith("/events/");
  if (!showNavbar) return null;

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const query = searchInput.trim();
    router.push(query ? `/discover?search=${encodeURIComponent(query)}` : "/discover");
  };

  const navLinks = [
    { name: "Discover", href: "/discover" },
    { name: "Recommendations", href: "/recommendations" },
    { name: "Map", href: "/map" },
    { name: "Communities", href: "/community" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/5 bg-background/60 backdrop-blur-md transition-all duration-300">
      <div className="mx-auto flex max-w-7xl h-16 items-center justify-between gap-2 lg:gap-4 px-4 lg:px-8">
        
        {/* Left Side: Logo & Search Box */}
        <div className="flex items-center gap-6">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-tr from-brand-indigo via-brand-blue to-brand-purple p-[1.5px] transition-transform duration-300 group-hover:scale-105">
              <div className="flex h-full w-full items-center justify-center rounded-[7px] bg-[#070a13] text-brand-blue group-hover:text-white transition-colors duration-300">
                <Terminal className="h-4 w-4" />
              </div>
            </div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-200 to-brand-blue bg-clip-text text-transparent group-hover:from-white group-hover:to-brand-purple transition-all duration-300">
              HackTrack
            </span>
          </Link>

          {/* Search form navigates to Discover with a search query. */}
          <form onSubmit={submitSearch} className="relative hidden lg:block w-56" role="search">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search events"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search events..."
              className="w-full pl-9 pr-3 py-1.5 bg-[#090f1d]/60 border border-white/5 rounded-lg text-xs text-slate-300 placeholder-slate-500 focus:outline-none focus:border-brand-blue/30 font-medium"
            />
          </form>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-3 lg:gap-8" aria-label="Primary navigation">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.name}
                href={link.href}
                className={`whitespace-nowrap text-xs lg:text-sm font-medium tracking-wide transition-colors duration-200 relative py-1 ${
                  isActive 
                    ? "text-brand-blue" 
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {link.name}
                {isActive && (
                  <span className="absolute bottom-0 left-0 h-[2px] w-full bg-brand-blue rounded-full shadow-[0_0_8px_rgba(59,130,246,0.6)]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Action Buttons: Sign In & Get Started */}
        <div className="hidden md:flex items-center gap-2 lg:gap-4 shrink-0">
          <Link
            href="/join"
            className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-white transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/join?action=get-started"
            className="whitespace-nowrap px-3 lg:px-4 py-2 border border-slate-700 bg-slate-900/60 hover:bg-slate-800 hover:border-slate-500 text-xs font-bold uppercase tracking-wider text-white transition-all rounded-lg"
          >
            Get Started
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="flex items-center justify-center p-2 text-slate-400 hover:text-white md:hidden"
        >
          {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-white/5 bg-[#0a0f1d] px-4 py-4 space-y-3">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 ${
                pathname === link.href ? "bg-white/5 text-brand-blue" : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              {link.name}
            </Link>
          ))}
          <div className="pt-4 border-t border-white/5">
            <Link
              href="/join"
              onClick={() => setMobileMenuOpen(false)}
              className="flex w-full items-center justify-center rounded-lg bg-gradient-to-r from-brand-indigo to-brand-blue px-4 py-2.5 text-center text-sm font-semibold text-white shadow-lg shadow-brand-indigo/20 hover:opacity-90"
            >
              Sign In
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
