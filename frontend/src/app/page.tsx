"use client";

import Link from "next/link";
import { ArrowRight, Compass, Sparkles, MapPin, Award, CheckCircle, Flame, Users, Calendar } from "lucide-react";
import { useState } from "react";

export default function Home() {
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

  // Pune Developer Avatars mockup
  const avatars = [
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80",
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80",
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80",
  ];

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex flex-col justify-center overflow-hidden py-12 md:py-24">
      
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-brand-blue/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/3 right-1/4 translate-x-1/2 translate-y-1/2 w-[400px] h-[400px] rounded-full bg-brand-purple/10 blur-[130px] pointer-events-none" />

      {/* Main Grid Content */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Panel: Description and Navigation */}
          <div className="lg:col-span-6 space-y-8 text-left">
            
            {/* Live Data Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald text-xs font-semibold uppercase tracking-wider animate-pulse-slow">
              <span className="h-2 w-2 rounded-full bg-brand-emerald shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
              Live Data Feed Active
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] text-white">
              Discover Pune's <span className="bg-gradient-to-r from-brand-blue via-brand-indigo to-brand-purple bg-clip-text text-transparent">Best</span>
            </h1>

            {/* Description */}
            <p className="text-slate-400 text-lg max-w-xl font-normal leading-relaxed">
              Hackathons, internships, workshops, and tech events — intelligently personalized for developers. Filter by stack, location, and prize pools.
            </p>

            {/* Call to Actions */}
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-brand-indigo via-brand-blue to-brand-blue/90 px-6 py-3.5 text-sm font-semibold tracking-wide text-white shadow-lg shadow-brand-indigo/25 hover:shadow-brand-indigo/35 transition-all duration-300 hover:translate-y-[-1px]"
              >
                <Compass className="h-4.5 w-4.5" />
                Explore Events
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 backdrop-blur-sm px-6 py-3.5 text-sm font-semibold tracking-wide text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all duration-300 hover:translate-y-[-1px]"
              >
                <Sparkles className="h-4.5 w-4.5 text-brand-purple" />
                Get Recommendations
              </Link>
            </div>

            {/* Developer Avatars Group */}
            <div className="pt-4 flex items-center gap-4">
              <div className="flex -space-x-2.5 overflow-hidden">
                {avatars.map((url, idx) => (
                  <img
                    key={idx}
                    className="inline-block h-8 w-8 rounded-full ring-2 ring-[#070a13] object-cover"
                    src={url}
                    alt="Developer Avatar"
                  />
                ))}
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-slate-300 ring-2 ring-[#070a13]">
                  +12K
                </div>
              </div>
              <span className="text-sm font-medium text-slate-500 tracking-wide">
                Join <strong className="text-slate-300 font-semibold">12,000+ devs</strong> in Pune
              </span>
            </div>

          </div>

          {/* Right Panel: Interactive 3D Mockup Cards & Map Overlay */}
          <div className="lg:col-span-6 relative flex justify-center items-center py-8">
            
            {/* The Cyber Dark Map Visual */}
            <div className="relative w-full aspect-square max-w-[460px] rounded-3xl border border-white/5 bg-[#090f1d] cyber-grid overflow-hidden flex items-center justify-center shadow-2xl shadow-black/80">
              
              {/* Radial gradient to mask edges of the grid map */}
              <div className="absolute inset-0 bg-radial-gradient from-transparent via-[#090f1d]/50 to-[#090f1d] pointer-events-none" />

              {/* Pulsing local map pin indicators representing Pune hotspots (Hinjewadi, Baner, Wakad) */}
              {/* Hotspot 1: Hinjewadi */}
              <div className="absolute top-[35%] left-[25%] flex items-center gap-2 group">
                <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-6 w-6 rounded-full bg-brand-blue/30 opacity-75"></span>
                  <span className="animate-ping absolute inline-flex h-4 w-4 rounded-full bg-brand-blue/50 opacity-75" style={{ animationDelay: "500ms" }}></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-blue shadow-[0_0_12px_rgba(79,140,255,1)]"></span>
                </span>
                <span className="text-[9px] font-extrabold font-mono text-slate-400 bg-slate-950/80 px-2 py-0.5 border border-white/5 rounded backdrop-blur-sm select-none tracking-widest uppercase">
                  Hinjewadi
                </span>
              </div>

              {/* Hotspot 2: Baner */}
              <div className="absolute bottom-[35%] right-[25%] flex items-center gap-2 group" style={{ animationDelay: "1s" }}>
                <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-6 w-6 rounded-full bg-brand-purple/30 opacity-75"></span>
                  <span className="animate-ping absolute inline-flex h-4 w-4 rounded-full bg-brand-purple/50 opacity-75" style={{ animationDelay: "500ms" }}></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-purple shadow-[0_0_12px_rgba(139,92,246,1)]"></span>
                </span>
                <span className="text-[9px] font-extrabold font-mono text-slate-400 bg-slate-950/80 px-2 py-0.5 border border-white/5 rounded backdrop-blur-sm select-none tracking-widest uppercase">
                  Baner
                </span>
              </div>

              {/* Hotspot 3: Wakad */}
              <div className="absolute top-[60%] left-[45%] flex items-center gap-2 group" style={{ animationDelay: "0.5s" }}>
                <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-6 w-6 rounded-full bg-brand-cyan/30 opacity-75"></span>
                  <span className="animate-ping absolute inline-flex h-4 w-4 rounded-full bg-brand-cyan/50 opacity-75" style={{ animationDelay: "500ms" }}></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-cyan shadow-[0_0_12px_rgba(6,182,212,1)]"></span>
                </span>
                <span className="text-[9px] font-extrabold font-mono text-slate-400 bg-slate-950/80 px-2 py-0.5 border border-white/5 rounded backdrop-blur-sm select-none tracking-widest uppercase">
                  Wakad
                </span>
              </div>

              {/* FLOATING CARD 1: Pune Web3 Buildathon */}
              <div
                className={`absolute top-[12%] left-[5%] w-[280px] glass-panel rounded-2xl p-4 shadow-xl border border-white/5 transition-all duration-500 cursor-pointer ${
                  hoveredCard === "web3" 
                    ? "scale-105 border-brand-blue/30 shadow-brand-blue/15 -translate-y-2" 
                    : "hover:scale-[1.02] translate-y-0"
                }`}
                onMouseEnter={() => setHoveredCard("web3")}
                onMouseLeave={() => setHoveredCard(null)}
              >
                <div className="flex items-start justify-between">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 font-bold text-brand-blue uppercase tracking-wider">
                    Hackathon
                  </span>
                  <button className="text-slate-500 hover:text-brand-blue transition-colors">
                    <CheckCircle className="h-4 w-4 text-brand-blue" />
                  </button>
                </div>
                
                <h3 className="mt-3 font-semibold text-slate-100 text-sm tracking-wide">
                  Pune Web3 Buildathon
                </h3>
                
                <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                  <MapPin className="h-3 w-3 text-slate-500" />
                  Hinjewadi Phase 1
                </div>

                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  <span className="text-[9px] bg-slate-800 text-slate-300 font-mono px-2 py-0.5 rounded border border-slate-700">
                    Solidity
                  </span>
                  <span className="text-[9px] bg-slate-800 text-slate-300 font-mono px-2 py-0.5 rounded border border-slate-700">
                    React
                  </span>
                </div>
              </div>

              {/* FLOATING CARD 2: AI/ML Sprint */}
              <div
                className={`absolute bottom-[15%] right-[5%] w-[270px] glass-panel rounded-2xl p-4 shadow-xl border border-white/5 transition-all duration-500 cursor-pointer ${
                  hoveredCard === "ai" 
                    ? "scale-105 border-brand-purple/30 shadow-brand-purple/15 -translate-y-2" 
                    : "hover:scale-[1.02] translate-y-0"
                }`}
                onMouseEnter={() => setHoveredCard("ai")}
                onMouseLeave={() => setHoveredCard(null)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5 text-brand-purple animate-pulse" />
                    <span className="text-[10px] px-2 py-0.5 rounded bg-brand-purple/10 border border-brand-purple/20 font-bold text-brand-purple uppercase tracking-wider">
                      Sprint
                    </span>
                  </div>
                  <div className="text-[10px] text-brand-purple font-semibold flex items-center gap-1">
                    <Award className="h-3 w-3" />
                    ₹5L Pool
                  </div>
                </div>

                <h3 className="mt-3 font-semibold text-slate-100 text-sm tracking-wide">
                  AI/ML Sprint
                </h3>

                <div className="mt-3.5 space-y-1.5">
                  <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                    <span>Registration 75% full</span>
                    <span className="text-brand-purple">2 Days Left</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-brand-indigo to-brand-purple rounded-full" style={{ width: "75%" }} />
                  </div>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>

      {/* Floating Design Review Control Panel */}
      <div className="fixed bottom-6 right-6 z-50 bg-[#090f1d]/90 border border-brand-blue/20 p-4 rounded-2xl shadow-xl shadow-black/80 backdrop-blur-md max-w-sm hidden md:block">
        <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-brand-purple" />
            Design Audit Switcher
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-brand-emerald shadow-[0_0_6px_rgba(16,185,129,0.8)] animate-pulse" />
        </div>
        <p className="text-[9px] text-slate-500 font-semibold tracking-wide uppercase mb-3">
          Instant jump to all 5 verified visual layouts:
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Link href="/profile" className="flex items-center gap-2 p-2 bg-[#04060c] border border-white/5 hover:border-brand-blue/30 rounded-xl transition-all text-[10px] font-bold text-slate-300 hover:text-white uppercase tracking-wider">
            <span className="text-slate-600 font-extrabold">01</span> Profile
          </Link>
          <Link href="/discover" className="flex items-center gap-2 p-2 bg-[#04060c] border border-white/5 hover:border-brand-blue/30 rounded-xl transition-all text-[10px] font-bold text-slate-300 hover:text-white uppercase tracking-wider">
            <span className="text-slate-600 font-extrabold">02</span> Discover
          </Link>
          <Link href="/join" className="flex items-center gap-2 p-2 bg-[#04060c] border border-white/5 hover:border-brand-blue/30 rounded-xl transition-all text-[10px] font-bold text-slate-300 hover:text-white uppercase tracking-wider">
            <span className="text-slate-600 font-extrabold">03</span> Auth Gate
          </Link>
          <Link href="/workspace" className="flex items-center gap-2 p-2 bg-[#04060c] border border-white/5 hover:border-brand-blue/30 rounded-xl transition-all text-[10px] font-bold text-slate-300 hover:text-white uppercase tracking-wider">
            <span className="text-slate-600 font-extrabold">04</span> IdeaGPT AI
          </Link>
        </div>
      </div>

    </div>
  );
}
