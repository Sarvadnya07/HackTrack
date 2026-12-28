"use client";

import MobileNav from "@/components/shared/MobileNav";
import Link from "next/link";
import { useState } from "react";
import { MapPin, Compass, Flame, Bell, Bot, Smartphone, Search, Info } from "lucide-react";

export default function MobileAppExperience() {
  const [activeTab, setActiveTab] = useState("home");
  const [phoneFrame, setPhoneFrame] = useState<"ios" | "android">("ios");

  // Mock data for mobile discovery
  const mobileEvents = [
    { title: "Pune AI Buildathon", host: "MIT-WPU Hackathon Division", match: 98, date: "Nov 01", location: "Kothrud, Pune" },
    { title: "Hedge Fund AI Nexus", host: "PICT Tech Division", match: 92, date: "Dec 12", location: "Dhankawadi, Pune" },
  ];

  return (
    <>
      <div className="space-y-8 max-w-6xl">
        {/* Preview / Sample Data Notice */}
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <p>
              <span className="font-bold uppercase tracking-wider text-amber-300 mr-1.5">
                Preview / Sample Data
              </span>
              This mobile emulator is a UI concept preview; live backend data and native mobile sync are not yet connected.
            </p>
          </div>
          <Link
            href="/discover"
            className="shrink-0 self-start sm:self-center text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 transition-colors"
          >
            Browse live events
          </Link>
        </div>
        
        {/* Page Title & Pipeline Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Smartphone className="h-6 w-6 text-brand-blue" />
              Mobile App Experience
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              A high-fidelity emulator representing HackTrack&apos;s native mobile developer ecosystem.
            </p>
          </div>

          {/* Toggle Device Frame */}
          <div className="flex bg-[#090f1d] p-0.5 rounded-xl border border-white/5 max-w-[200px]">
            <button
              onClick={() => setPhoneFrame("ios")}
              className={`flex-1 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wider rounded-lg transition-all ${
                phoneFrame === "ios" ? "bg-brand-blue text-white" : "text-slate-500 hover:text-slate-300"
              }`}
            >
              iOS
            </button>
            <button
              onClick={() => setPhoneFrame("android")}
              className={`flex-1 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wider rounded-lg transition-all ${
                phoneFrame === "android" ? "bg-brand-purple text-white" : "text-slate-500 hover:text-slate-300"
              }`}
            >
              Android
            </button>
          </div>
        </section>

        {/* Emulator Container */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: Phone Frame Mock-up */}
          <div className="lg:col-span-6 flex justify-center py-4">
            
            {/* Outer Case */}
            <div className={`relative w-[340px] h-[680px] bg-[#090e1a] rounded-[50px] p-3 shadow-[0_15px_50px_rgba(0,0,0,0.8)] border-4 ${
              phoneFrame === "ios" ? "border-slate-800" : "border-slate-700"
            } flex flex-col justify-between overflow-hidden`}>
              
              {/* Dynamic Island / Notch */}
              <div className="absolute top-4 left-1/2 -translate-x-1/2 h-5 w-24 bg-black rounded-full z-50 flex items-center justify-center">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-900 absolute right-3" />
              </div>

              {/* Status Bar */}
              <div className="pt-5 px-6 flex items-center justify-between text-[10px] font-extrabold text-slate-400 select-none z-10">
                <span>9:41 AM</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span>5G</span>
                  <span>🔋 98%</span>
                </div>
              </div>

              {/* Dynamic Inner Screen Area */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 scrollbar-none relative">
                
                {/* 1. Mobile Home View */}
                {activeTab === "home" && (
                  <div className="space-y-4 pt-1">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[8px] font-extrabold text-slate-500 uppercase tracking-widest">Good Morning</span>
                        <h4 className="text-sm font-extrabold text-white">Alex Chen</h4>
                      </div>
                      <Bell className="h-4.5 w-4.5 text-slate-400 hover:text-white" />
                    </div>

                    {/* Streak Alert Card */}
                    <div className="p-3 bg-gradient-to-br from-[#1b1c31] to-[#121826] border border-brand-purple/20 rounded-2xl flex items-center justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1 text-[9px] font-bold text-brand-purple">
                          <Flame className="h-3.5 w-3.5 animate-pulse" />
                          <span>4 DAY HACKING STREAK</span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-semibold">12 targets active on Radar</p>
                      </div>
                      <span className="text-xs font-mono font-extrabold text-brand-purple">88%</span>
                    </div>

                    {/* Mini Opportunities */}
                    <div className="space-y-2">
                      <span className="text-[8px] font-extrabold text-slate-500 uppercase tracking-widest block">Top Matches</span>
                      {mobileEvents.map((e, idx) => (
                        <div key={idx} className="p-3 bg-[#121826] border border-white/5 rounded-2xl space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-brand-blue/10 text-brand-blue border border-brand-blue/20">
                              {e.match}% Match
                            </span>
                            <span className="text-[8px] font-mono text-slate-500">{e.date}</span>
                          </div>
                          <h5 className="text-xs font-bold text-white">{e.title}</h5>
                          <p className="text-[9px] text-slate-400">{e.host}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Mobile Discover View */}
                {activeTab === "discover" && (
                  <div className="space-y-4 pt-1">
                    <div className="relative w-full">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                      <input
                        type="text"
                        placeholder="Search Pune opportunities..."
                        className="w-full pl-8 pr-3 py-1.5 bg-[#121826] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 text-[10px]"
                        readOnly
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {["AI Events", "Web3 Hubs", "Pune Colleges", "Guilds"].map((c, idx) => (
                        <div key={idx} className="p-3 bg-[#121826] border border-white/5 rounded-2xl text-center hover:border-brand-blue/20 transition-all cursor-pointer">
                          <Compass className="h-5 w-5 text-brand-blue mx-auto mb-1.5" />
                          <span className="text-[9px] font-extrabold text-slate-300 uppercase tracking-wider block">{c}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Mobile Radar Recommendations */}
                {activeTab === "recommendations" && (
                  <div className="space-y-4 pt-1">
                    <span className="text-[8px] font-extrabold text-slate-500 uppercase tracking-widest block">AI Career Radar</span>
                    <div className="p-4 bg-gradient-to-br from-brand-indigo/10 to-[#121826] border border-brand-indigo/20 rounded-2xl text-center space-y-3">
                      <Bot className="h-8 w-8 text-brand-blue mx-auto animate-bounce" />
                      <h5 className="text-xs font-bold text-white uppercase tracking-wider">AI Growth Orbit Active</h5>
                      <p className="text-[9px] text-slate-400 leading-relaxed">We analyzed 32 local internships. Focus on advanced RAG models.</p>
                      <button className="w-full py-2 bg-brand-blue text-white text-[9px] font-extrabold uppercase rounded-lg">
                        View Path Guides
                      </button>
                    </div>
                  </div>
                )}

                {/* 4. Mobile Map Discovery Heatmap */}
                {activeTab === "map" && (
                  <div className="space-y-4 pt-1">
                    <div className="h-44 w-full bg-[#121826] border border-white/5 rounded-2xl relative overflow-hidden flex items-center justify-center">
                      <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] opacity-40" />
                      <div className="absolute h-8 w-8 rounded-full bg-brand-blue/20 border border-brand-blue flex items-center justify-center animate-pulse z-10">
                        <MapPin className="h-4 w-4 text-brand-blue" />
                      </div>
                      <span className="absolute bottom-2 left-2 text-[8px] font-mono text-slate-400 bg-slate-950/80 px-2 py-0.5 rounded">
                        Map: Pune Central
                      </span>
                    </div>
                  </div>
                )}

                {/* 5. Mobile Profile View */}
                {activeTab === "profile" && (
                  <div className="space-y-4 pt-1 text-center">
                    <img
                      src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80"
                      alt="Profile"
                      className="h-16 w-16 rounded-full border-2 border-brand-blue/30 mx-auto object-cover"
                    />
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-extrabold text-white">Alex Chen</h4>
                      <p className="text-[9px] text-slate-500 uppercase tracking-widest">PICT STUDENT • PUNE</p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-[#121826] border border-white/5 p-2 rounded-2xl">
                      <div>
                        <div className="text-xs font-mono font-bold text-white">12</div>
                        <span className="text-[7px] text-slate-500 uppercase tracking-wider block">Events</span>
                      </div>
                      <div>
                        <div className="text-xs font-mono font-bold text-brand-blue">98%</div>
                        <span className="text-[7px] text-slate-500 uppercase tracking-wider block">Score</span>
                      </div>
                      <div>
                        <div className="text-xs font-mono font-bold text-brand-purple">4</div>
                        <span className="text-[7px] text-slate-500 uppercase tracking-wider block">Guilds</span>
                      </div>
                    </div>
                  </div>
                )}

              </div>

              {/* Bottom Nav bar inside mobile frame */}
              <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />
            </div>

          </div>

          {/* RIGHT: Emulator Details & Tech Specs */}
          <div className="lg:col-span-6 space-y-6">
            
            {/* Device Info */}
            <div className="glass-panel p-6 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Mobile Core Specifications</span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Swipe, Pin, and Sync Everywhere</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Our mobile-first ecosystem represents a startup-unicorn grade layout that operates natively on both iOS and Android. Built with robust caching, real-time push engines, and localized geographic event indices.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-3.5 bg-[#090f1d] border border-white/5 rounded-xl">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase block tracking-wider">Local Cache</span>
                  <div className="text-sm font-mono font-extrabold text-brand-blue mt-1">Active (SQLite)</div>
                </div>

                <div className="p-3.5 bg-[#090f1d] border border-white/5 rounded-xl">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase block tracking-wider">Sync Latency</span>
                  <div className="text-sm font-mono font-extrabold text-brand-purple mt-1">&lt; 15ms</div>
                </div>
              </div>
            </div>

            {/* Smart Alerts & Notification Emulator */}
            <div className="glass-panel p-6 rounded-2xl bg-[#121826] border border-white/5 space-y-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Mobile Push Notification center</h4>
              
              <div className="space-y-3">
                <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex gap-3 items-start">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-blue mt-1.5 shrink-0" />
                  <div className="space-y-0.5">
                    <span className="text-[8px] font-extrabold text-slate-500 uppercase block">12 Minutes Ago</span>
                    <h5 className="text-xs font-extrabold text-slate-200">New match detected near Pune</h5>
                    <p className="text-[10px] text-slate-400">MIT-WPU Hackathon Division posted a $10k pool summit.</p>
                  </div>
                </div>

                <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex gap-3 items-start">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-purple mt-1.5 shrink-0" />
                  <div className="space-y-0.5">
                    <span className="text-[8px] font-extrabold text-slate-500 uppercase block">1 Hour Ago</span>
                    <h5 className="text-xs font-extrabold text-slate-200">AI Coach Career Path Refinement</h5>
                    <p className="text-[10px] text-slate-400">Your resume score was benchmarked. 15% skill gap detected.</p>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </>
  );
}
