"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  LayoutDashboard, 
  Map, 
  Bell, 
  Settings, 
  HelpCircle, 
  LogOut, 
  Sparkles, 
  Brain,
  MessageSquare,
  Compass,
  Bookmark,
  User,
  X,
  Calendar,
  Chrome,
  Check,
  Copy,
  ExternalLink,
  Lock,
  RefreshCw
} from "lucide-react";

// ─── Framer Motion variants ────────────────────────────────────

const sidebarContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.03, delayChildren: 0.05 },
  },
};

const sidebarItemVariants = {
  hidden: { opacity: 0, x: -8 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.15, ease: "easeOut" as const } },
};

const modalVariants = {
  hidden: { scale: 0.95, opacity: 0 },
  visible: { 
    scale: 1, 
    opacity: 1, 
    transition: { 
      type: "spring" as const,
      stiffness: 300,
      damping: 25 
    } 
  }
};

interface PortalLayoutProps {
  children: React.ReactNode;
}

export default function PortalLayout({ children }: PortalLayoutProps) {
  const pathname = usePathname();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"calendar" | "extension">("calendar");
  const [copiedToken, setCopiedToken] = useState(false);

  const syncToken = "ht_live_devintel_alex_88f921e0";

  // Minimal primary navigation links (Workflow-first core interface)
  const primaryLinks = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Discover Opportunities", href: "/discover", icon: Compass },
    { name: "Recommendations Radar", href: "/recommendations", icon: Sparkles },
    { name: "Saved Events", href: "/dashboard?tab=saved", icon: Bookmark },
    { name: "Community Feed", href: "/community", icon: MessageSquare },
    { name: "Developer Profile", href: "/profile", icon: User },
  ];

  const handleCopyToken = () => {
    navigator.clipboard.writeText(syncToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#070a13] flex flex-col font-sans">
      
      {/* 1. TOP PORTAL HEADER */}
      <header className="h-16 w-full border-b border-white/5 bg-[#090f1d] flex items-center justify-between px-6 sticky top-0 z-40">
        
        {/* Left Side: logo */}
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-2 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-brand-indigo to-brand-blue p-[1px]">
              <div className="flex h-full w-full items-center justify-center rounded-[7px] bg-[#070a13] text-brand-blue group-hover:text-white transition-colors duration-200">
                <Brain className="h-4 w-4" />
              </div>
            </div>
            <span className="font-extrabold tracking-tight text-white group-hover:text-brand-blue transition-colors text-sm">
              HackTrack
            </span>
          </Link>
        </div>

        {/* Center: Primary Quick Navigation tabs (Workflow-first) */}
        <nav className="hidden md:flex items-center gap-6">
          {[
            { name: "Discover Opportunities", href: "/discover" },
            { name: "My Dashboard", href: "/dashboard" },
            { name: "AI Recommendations", href: "/recommendations" }
          ].map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.name}
                href={link.href}
                className={`text-[10px] font-bold tracking-wider uppercase transition-colors py-1 relative ${
                  isActive ? "text-brand-blue" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {link.name}
                {isActive && (
                  <span className="absolute bottom-0 left-0 w-full h-[2px] bg-brand-blue rounded-full shadow-[0_0_8px_rgba(59,130,246,0.6)]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Side: Quick Action Icons */}
        <div className="flex items-center gap-4">
          
          {/* Notifications Trigger */}
          <Link
            href="/notifications"
            className="relative p-2 rounded-lg bg-white/5 border border-white/5 text-slate-400 hover:text-white transition-all hover:bg-white/10"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-brand-pink shadow-[0_0_8px_rgba(236,72,153,0.8)] animate-pulse" />
          </Link>

          {/* Settings Trigger -> Opens Integrations settings cleanly */}
          <button 
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 rounded-lg bg-white/5 border border-white/5 text-slate-400 hover:text-white transition-all hover:bg-white/10"
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* Profile Trigger */}
          <Link
            href="/profile"
            className="h-8 w-8 rounded-full border border-brand-blue/30 overflow-hidden hover:border-brand-purple transition-all hover:scale-105"
          >
            <img
              src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80"
              alt="Alex Chen Profile"
              className="h-full w-full object-cover"
            />
          </Link>
        </div>

      </header>

      {/* 2. MAIN LAYOUT CONTAINER (SIDEBAR + CONTENT) */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* SIDEBAR NAVIGATION */}
        <aside className="hidden lg:flex w-60 border-r border-white/5 bg-[#090f1d] flex-col justify-between p-5 overflow-y-auto shrink-0 select-none">
          
          <div className="space-y-6">
            
            {/* System Title */}
            <div className="space-y-1">
              <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-widest block px-1.5">
                Core Workspace
              </span>
              <div className="inline-flex items-center gap-1 text-[8px] font-bold text-slate-400 bg-slate-800/50 border border-white/5 px-2 py-0.5 rounded-full uppercase tracking-wider">
                <span className="h-1 w-1 rounded-full bg-brand-emerald shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
                Opportunities Hub
              </div>
            </div>

            {/* Menu Links */}
            <motion.nav
              className="space-y-1"
              variants={sidebarContainerVariants}
              initial="hidden"
              animate="visible"
            >
              {primaryLinks.map((link) => {
                const Icon = link.icon;
                const isActive = pathname === link.href || (link.name === "Saved Events" && pathname === "/dashboard" && pathname.includes("tab=saved"));
                return (
                  <motion.div key={link.name} variants={sidebarItemVariants}>
                    <Link
                      href={link.href}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                        isActive 
                          ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10 font-bold" 
                          : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${isActive ? "text-brand-blue" : "text-slate-500"}`} />
                      {link.name}
                    </Link>
                  </motion.div>
                );
              })}
            </motion.nav>

          </div>

          <div className="space-y-5 pt-4 border-t border-white/5">
            
            {/* Pro Upgrade Advertisement banner */}
            <div className="p-3.5 bg-gradient-to-br from-[#0c1328] to-[#070a13] border border-white/5 rounded-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-20 h-20 bg-brand-purple/10 blur-xl pointer-events-none rounded-full" />
              <h5 className="text-[9px] font-bold text-slate-200 tracking-wider flex items-center gap-1 uppercase">
                <Sparkles className="h-3 w-3 text-brand-purple" />
                Upgrade to Pro
              </h5>
              <p className="text-[8px] text-slate-500 leading-relaxed mt-1 mb-2.5">
                Unlock semantic search, career pathing & resume diagnostics.
              </p>
              <button className="w-full py-1 bg-[#090f1d] hover:bg-[#131b34] text-[8px] font-bold uppercase tracking-wider text-slate-300 rounded-lg border border-white/10 transition-colors">
                Upgrade Now
              </button>
            </div>

            {/* Help / Logout */}
            <div className="space-y-0.5 text-slate-400">
              <Link
                href="/support"
                className="flex items-center gap-2.5 px-3 py-1.5 text-[10px] font-semibold hover:text-white transition-colors"
              >
                <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
                Support
              </Link>
              <Link
                href="/join"
                className="flex items-center gap-2.5 px-3 py-1.5 text-[10px] font-semibold hover:text-brand-pink transition-colors"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-500" />
                Sign Out
              </Link>
            </div>

          </div>

        </aside>

        {/* ─── PREMIUM SETTINGS & INTEGRATIONS MODAL ─── */}
        <AnimatePresence>
          {isSettingsOpen && (
            <>
              {/* Backdrop blur overlay */}
              <motion.div 
                className="absolute inset-0 bg-[#070a13]/70 backdrop-blur-sm z-40 cursor-default"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsSettingsOpen(false)}
              />

              {/* Centered Modal Container */}
              <div className="absolute inset-0 flex items-center justify-center z-50 p-4 pointer-events-none">
                <motion.div
                  className="w-full max-w-lg bg-[#0b1020] border border-white/5 rounded-2xl p-6 shadow-2xl flex flex-col pointer-events-auto select-none overflow-hidden relative"
                  variants={modalVariants}
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                >
                  {/* Close button */}
                  <button 
                    onClick={() => setIsSettingsOpen(false)}
                    className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/5 border border-white/5 hover:border-white/10 text-slate-400 hover:text-white transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  {/* Header Title */}
                  <div className="space-y-1 mb-5">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <Settings className="h-4 w-4 text-brand-blue" />
                      Settings & Integrations
                    </h3>
                    <p className="text-[10px] text-slate-500 font-semibold tracking-wide uppercase">
                      Manage workspace APIs & companion utilities
                    </p>
                  </div>

                  {/* Tab Selector */}
                  <div className="flex bg-[#090f1d] p-0.5 rounded-xl border border-white/5 w-full mb-6">
                    <button
                      onClick={() => setSettingsTab("calendar")}
                      className={`flex-1 py-2 text-center text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                        settingsTab === "calendar"
                          ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Calendar Sync
                    </button>
                    <button
                      onClick={() => setSettingsTab("extension")}
                      className={`flex-1 py-2 text-center text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                        settingsTab === "extension"
                          ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      <Chrome className="h-3.5 w-3.5" />
                      Browser Extension
                    </button>
                  </div>

                  {/* Tab Content */}
                  <div className="flex-1 min-h-[220px]">
                    {settingsTab === "calendar" ? (
                      <div className="space-y-4">
                        <div className="p-4 bg-[#090f1d] border border-white/5 rounded-xl flex items-start gap-3">
                          <div className="p-2 rounded-lg bg-brand-blue/10 border border-brand-blue/20 text-brand-blue mt-0.5">
                            <Calendar className="h-4 w-4" />
                          </div>
                          <div className="space-y-1">
                            <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500 block">
                              Active Calendar Connection
                            </span>
                            <h4 className="text-xs font-bold text-slate-200">Google Calendar</h4>
                            <p className="text-[10px] text-slate-500 leading-normal">
                              Hackathon registration milestones and event kickoff timings are automatically synchronised.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 bg-white/5 border border-white/5 p-3 rounded-xl">
                          <span className="flex items-center gap-2">
                            <Lock className="h-3.5 w-3.5 text-slate-500" />
                            Auto-sync schedules
                          </span>
                          <span className="text-brand-emerald font-bold tracking-wider uppercase text-[9px] bg-brand-emerald/10 border border-brand-emerald/20 px-2.5 py-0.5 rounded">
                            Active
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="p-4 bg-[#090f1d] border border-white/5 rounded-xl flex items-start gap-3">
                          <div className="p-2 rounded-lg bg-brand-purple/10 border border-brand-purple/20 text-brand-purple mt-0.5">
                            <Chrome className="h-4 w-4" />
                          </div>
                          <div className="space-y-1 flex-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500 block">
                                Companion utility
                              </span>
                              <span className="text-[9px] font-bold text-slate-500">v1.2.4</span>
                            </div>
                            <h4 className="text-xs font-bold text-slate-200">Chrome Opportunity Scraper</h4>
                            <p className="text-[10px] text-slate-500 leading-normal">
                              Clip opportunities directly from Devpost, Unstop, or Twitter, and sync them to your Saved tab instantly.
                            </p>
                          </div>
                        </div>

                        {/* Copy API key */}
                        <div className="space-y-1.5">
                          <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500 block px-1">
                            API Synchronisation Token
                          </span>
                          <div className="flex gap-2">
                            <div className="flex-1 bg-[#04060c] border border-white/5 rounded-xl px-3 py-2 font-mono text-[10px] text-brand-blue flex items-center justify-between truncate select-text">
                              <span>{syncToken}</span>
                            </div>
                            <button
                              onClick={handleCopyToken}
                              className="px-3.5 py-2 bg-[#090f1d] border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-wider text-slate-300 hover:text-white rounded-xl transition-all flex items-center gap-1.5"
                            >
                              {copiedToken ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-brand-emerald" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Download link */}
                        <div className="pt-2">
                          <a
                            href="https://chrome.google.com/webstore"
                            target="_blank"
                            className="w-full py-2.5 bg-gradient-to-r from-brand-indigo to-brand-blue text-white text-[10px] font-bold uppercase tracking-wider rounded-xl shadow-lg shadow-brand-indigo/15 hover:shadow-brand-indigo/25 flex items-center justify-center gap-1.5"
                          >
                            Install Extension
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Modal Footer status */}
                  <div className="pt-4 border-t border-white/5 mt-5 flex items-center justify-between text-[8px] text-slate-500 font-semibold tracking-wider uppercase">
                    <span>Active Gateway: EU-West</span>
                    <span className="text-brand-emerald">Synced</span>
                  </div>

                </motion.div>
              </div>
            </>
          )}
        </AnimatePresence>

        {/* WORKSPACE CONTENT FRAME */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 relative">
          {children}
        </main>

      </div>

    </div>
  );
}

