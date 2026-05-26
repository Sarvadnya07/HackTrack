"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  Sparkles, 
  X, 
  Compass, 
  User, 
  Laptop, 
  Lock, 
  LayoutDashboard, 
  Bot, 
  Brain, 
  Cpu, 
  Briefcase, 
  Radio, 
  Users, 
  Map, 
  Bell, 
  Smartphone, 
  Chrome, 
  BookOpen,
  Sliders,
  ChevronRight,
  Target
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function PlatformNavigator() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  // Highlight active path
  const isActive = (path: string) => pathname === path;

  // Categories grid
  const imageScreens = [
    { name: "Landing OS", href: "/", icon: Sparkles, tag: "IMAGE 5" },
    { name: "Explore Events", href: "/discover", icon: Compass, tag: "IMAGE 2" },
    { name: "Developer Profile", href: "/profile", icon: User, tag: "IMAGE 1" },
    { name: "IdeaGPT Workspace", href: "/workspace", icon: Laptop, tag: "IMAGE 4" },
    { name: "Auth Nexus Gate", href: "/join", icon: Lock, tag: "IMAGE 3" },
  ];

  const ecosystemScreens = [
    { name: "OS Pipeline", href: "/dashboard", icon: LayoutDashboard, tag: "SAVED" },
    { name: "AI Career Coach", href: "/coach", icon: Bot, tag: "COACH" },
    { name: "Pathfinder AI", href: "/career", icon: Brain, tag: "ROADMAP" },
    { name: "Resume Intel", href: "/intelligence", icon: Cpu, tag: "ANALYTICS" },
    { name: "Internship matches", href: "/internships", icon: Briefcase, tag: "CAREERS" },
    { name: "Scrapers Telemetry", href: "/command-center", icon: Sliders, tag: "CONTROL" },
    { name: "Developer Collab", href: "/collab", icon: Users, tag: "MATCHING" },
    { name: "Live Activity Ledger", href: "/stream", icon: Radio, tag: "SCRAPERS" },
    { name: "Communities", href: "/community", icon: Users, tag: "COLLEGES" },
    { name: "Hotspots Map", href: "/map", icon: Map, tag: "LOCAL" },
    { name: "System Alerts", href: "/notifications", icon: Bell, tag: "LOGS" },
    { name: "Mobile Client", href: "/mobile", icon: Smartphone, tag: "EMULATOR" },
    { name: "Extension Hub", href: "/extension", icon: Chrome, tag: "KEYS" },
    { name: "Developer KB", href: "/knowledge", icon: BookOpen, tag: "RESOURCE" },
  ];

  return (
    <div className="fixed bottom-6 right-6 z-[9999] select-none text-slate-300">
      
      {/* ─── FLOATING TOGGLE SPHERE ─── */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="h-12 w-12 rounded-full bg-gradient-to-tr from-brand-indigo via-brand-blue to-brand-purple p-[1.5px] shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center relative group"
      >
        {/* Pulsing ring */}
        <span className="absolute inset-0 rounded-full bg-brand-blue/30 animate-ping opacity-75 pointer-events-none group-hover:animate-none" />
        
        <div className="h-full w-full rounded-full bg-[#070a13] flex items-center justify-center text-brand-blue group-hover:text-white transition-colors">
          {isOpen ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5 text-brand-purple animate-pulse" />}
        </div>
      </button>

      {/* ─── EXPANDED HUB PANEL ─── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 15 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="absolute bottom-16 right-0 w-[420px] bg-[#0b1020]/95 border border-brand-blue/20 rounded-2xl shadow-2xl backdrop-blur-md p-5 flex flex-col gap-4 overflow-hidden"
          >
            {/* Background Grid Accent */}
            <div className="absolute inset-0 cyber-grid opacity-[0.03] pointer-events-none" />

            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/5 pb-3 relative z-10">
              <div className="space-y-0.5">
                <h4 className="text-xs font-extrabold uppercase tracking-widest text-white flex items-center gap-1.5">
                  <Target className="h-4 w-4 text-brand-purple animate-pulse" />
                  Ecosystem Navigator
                </h4>
                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                  Audit site-wide design, features, and specs
                </p>
              </div>
              <span className="text-[8px] font-bold text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-2 py-0.5 rounded uppercase tracking-wider">
                Telemetry Active
              </span>
            </div>

            {/* Content Scroller */}
            <div className="flex-1 max-h-[380px] overflow-y-auto pr-1 space-y-5 scrollbar-thin relative z-10">
              
              {/* Category 1: Audit targets (Screens from screenshots) */}
              <div className="space-y-2">
                <span className="text-[8.5px] font-extrabold uppercase tracking-widest text-brand-blue block px-1">
                  Screens Matching Screenshots
                </span>
                
                <div className="grid grid-cols-1 gap-2">
                  {imageScreens.map(scr => {
                    const Icon = scr.icon;
                    const active = isActive(scr.href);
                    return (
                      <Link
                        key={scr.name}
                        href={scr.href}
                        onClick={() => setIsOpen(false)}
                        className={`p-2.5 rounded-xl border flex items-center justify-between transition-all group ${
                          active 
                            ? "bg-brand-indigo/15 border-brand-blue text-white font-bold" 
                            : "bg-[#04060c]/60 border-white/5 hover:border-slate-800 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className={`h-4 w-4 ${active ? "text-brand-blue" : "text-slate-500 group-hover:text-slate-400"}`} />
                          <span className="text-[10px] font-bold uppercase tracking-wider">{scr.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[7.5px] font-extrabold bg-slate-900 border border-white/5 px-2 py-0.5 rounded text-slate-500 tracking-wider">
                            {scr.tag}
                          </span>
                          <ChevronRight className="h-3 w-3 text-slate-600 group-hover:text-white transition-colors" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Category 2: Advanced Ecosystem (Phase 5 Screens) */}
              <div className="space-y-2">
                <span className="text-[8.5px] font-extrabold uppercase tracking-widest text-brand-purple block px-1">
                  Ecosystem Modules (Phase 5)
                </span>
                
                <div className="grid grid-cols-2 gap-2">
                  {ecosystemScreens.map(scr => {
                    const Icon = scr.icon;
                    const active = isActive(scr.href);
                    return (
                      <Link
                        key={scr.name}
                        href={scr.href}
                        onClick={() => setIsOpen(false)}
                        className={`p-2 rounded-lg border flex items-center justify-between transition-all group ${
                          active 
                            ? "bg-brand-purple/10 border-brand-purple text-white font-bold" 
                            : "bg-[#04060c]/40 border-white/5 hover:border-slate-800 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-brand-purple" : "text-slate-500 group-hover:text-slate-400"}`} />
                          <span className="text-[9px] font-semibold tracking-wide truncate">{scr.name}</span>
                        </div>
                        <span className="text-[6.5px] font-bold text-slate-600 shrink-0 select-none tracking-wider">
                          {scr.tag}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>

            </div>

            {/* Footer telemetry */}
            <div className="pt-3 border-t border-white/5 mt-1 flex items-center justify-between text-[8px] text-slate-500 font-semibold tracking-wider uppercase relative z-10">
              <span>Next.js turbopack compiler</span>
              <span className="text-brand-blue">Build complete</span>
            </div>

          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
