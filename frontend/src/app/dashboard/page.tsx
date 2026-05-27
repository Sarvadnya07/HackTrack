"use client";

import PortalLayout from "@/components/PortalLayout";
import { Clock, Calendar, Award, Trash2, CheckCircle2, ChevronRight, RefreshCw, Layers, Check, Sparkles, Filter, Edit3, Activity, Laptop } from "lucide-react";
import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

interface DashboardEvent {
  id: string;
  title: string;
  category: string;
  timingBadge?: string;
  description: string;
  dates: string;
  prizePool: string;
  scratchpad: string;
  status: "saved" | "interested" | "registered" | "attended";
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<"saved" | "interested" | "registered" | "attended">("saved");
  const [filterQuery, setFilterQuery] = useState("");
  const [scratchpadText, setScratchpadText] = useState(
    "- Team: Alex (Smart Contracts), Sam (Frontend)\n- Ideas: Defi yield aggregator with gasless tx.\n- Tech Stack: Rust, React, Anchor\n- Next Timeline: draft by Friday."
  );
  const [calendarConnected, setCalendarConnected] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  
  // Priority 4 Accordion state
  const [showAdvancedAnalytics, setShowAdvancedAnalytics] = useState(false);

  // Countdown State
  const [timeLeft, setTimeLeft] = useState({ hours: 48, minutes: 12, seconds: 59 });

  // Sync tab from URL query params (Saved Events sidebar link integration)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab === "saved" || tab === "interested" || tab === "registered" || tab === "attended") {
        setActiveTab(tab as any);
      }
    }
  }, []);

  const tabData = {
    saved: {
      title: "Solana Hyperdrive Hackathon",
      category: "Web3 Protocol",
      description: "Build the next generation of decentralized networks. This is your primary portfolio milestone target for the third quarter.",
      dates: "Oct 15 - Nov 20",
      prize: "$1,000,000 USD Pool",
      badge: "Deadline Approaching",
      badgeStyle: "bg-red-950/40 border border-red-500/20 text-red-400 animate-pulse",
      hours: timeLeft.hours,
      minutes: timeLeft.minutes,
      seconds: timeLeft.seconds,
      isClose: true,
      workspaceAvailable: true
    },
    interested: {
      title: "PICT Tech Nexus 2026",
      category: "Ecosystem Sprint",
      description: "Pune's biggest inter-collegiate hackathon focus area for open-source and Web3 tooling.",
      dates: "Nov 18 - Nov 20",
      prize: "₹5,00,000 INR Pool",
      badge: "Highly Ranked",
      badgeStyle: "bg-brand-blue/10 border border-brand-blue/20 text-brand-blue",
      hours: 72,
      minutes: 0,
      seconds: 0,
      isClose: false,
      workspaceAvailable: false
    },
    registered: {
      title: "Pune AI Buildathon 2026",
      category: "Artificial Intelligence",
      description: "Build agents, tools, and multi-modal assistants utilizing state-of-the-art open models.",
      dates: "Dec 05 - Dec 08",
      prize: "$50,000 USD Pool",
      badge: "Confirmed",
      badgeStyle: "bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald",
      hours: 120,
      minutes: 30,
      seconds: 0,
      isClose: false,
      workspaceAvailable: true
    },
    attended: {
      title: "Pune Web3 Buildathon 2024",
      category: "Decentralized Finance",
      description: "Hinjewadi Phase 1 regional showcase event for smart contracts escrows and DeFi yield aggregation.",
      dates: "Completed Oct 10",
      prize: "₹2,50,000 INR Pool",
      badge: "Completed",
      badgeStyle: "bg-slate-800 border border-slate-700 text-slate-400",
      hours: 0,
      minutes: 0,
      seconds: 0,
      isClose: false,
      workspaceAvailable: false
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        let s = prev.seconds - 1;
        let m = prev.minutes;
        let h = prev.hours;

        if (s < 0) {
          s = 59;
          m -= 1;
        }
        if (m < 0) {
          m = 59;
          h -= 1;
        }
        if (h < 0) {
          clearInterval(timer);
          return { hours: 0, minutes: 0, seconds: 0 };
        }

        return { hours: h, minutes: m, seconds: s };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatNum = (num: number) => num.toString().padStart(2, "0");

  const handleRegister = () => {
    setIsRegistering(true);
    setTimeout(() => {
      setIsRegistering(false);
      setIsRegistered(true);
    }, 1000);
  };

  return (
    <PortalLayout>
      <div className="space-y-12 max-w-6xl mx-auto pb-12">
        
        {/* Title and Pipeline Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/5 pb-6">
          <div className="space-y-1.5">
            <h2 className="text-3xl font-extrabold tracking-tight text-white">Saved Events</h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide uppercase">
              Opportunity Pipeline • 3 deadlines active
            </p>
          </div>

          {/* Quick Dashboard Filter */}
          <div className="relative w-full md:w-64">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Filter opportunities..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none text-xs font-semibold tracking-wide"
            />
          </div>
        </section>

        {/* Navigation Tabs (Quiet Workflow Bar) */}
        <nav className="flex bg-[#090f1d] p-1 rounded-xl border border-white/5 max-w-md">
          {(["saved", "interested", "registered", "attended"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 text-center text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${
                activeTab === tab
                  ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10 shadow-sm"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {tab}
            </button>
          ))}
        </nav>

        {/* ─── DASHBOARD CORE LAYOUT (4-TIER HIERARCHY) ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          
          {/* LEFT COLUMN: MAIN WORKFLOW STAGE (Priority 1 Core Content) */}
          <div className="lg:col-span-8 space-y-8">
            
            {/* PRIORITY 1: Dominant Saved Opportunity Panel (Dynamic activeTab content) */}
            <div className="rounded-2xl border border-brand-blue/10 bg-gradient-to-br from-[#0c1328] via-[#0d1324] to-[#070a13] p-8 relative overflow-hidden group shadow-xl">
              <div className="absolute top-0 right-0 w-48 h-48 bg-brand-blue/5 blur-3xl pointer-events-none rounded-full" />
              
              <div className="space-y-6">
                
                <div className="flex items-center gap-2.5">
                  <span className={`text-[8px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded ${tabData[activeTab].badgeStyle}`}>
                    {tabData[activeTab].badge}
                  </span>
                  <span className="text-[8px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                    {tabData[activeTab].category}
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-2xl font-extrabold tracking-tight text-white leading-tight">
                    {tabData[activeTab].title}
                  </h3>
                  <p className="text-sm text-slate-400 font-normal leading-relaxed max-w-lg">
                    {tabData[activeTab].description}
                  </p>
                </div>

                {/* Calendar & Prize info */}
                <div className="grid grid-cols-2 gap-4 text-xs font-semibold text-slate-400 pt-2 max-w-sm">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-slate-500" />
                    <span>{tabData[activeTab].dates}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-slate-500" />
                    <span className="text-brand-emerald font-bold">{tabData[activeTab].prize}</span>
                  </div>
                </div>

                {/* Countdown and Action Buttons */}
                <div className="space-y-4 pt-6 border-t border-white/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  
                  <div className="space-y-1">
                    <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">
                      {activeTab === "attended" ? "Event Completed" : "Time remaining"}
                    </span>
                    <div className="flex items-center gap-1.5 font-mono text-2xl font-extrabold text-white text-neon-blue">
                      <span>{formatNum(tabData[activeTab].hours)}</span>
                      <span className="animate-pulse text-brand-blue">:</span>
                      <span>{formatNum(tabData[activeTab].minutes)}</span>
                      <span className="animate-pulse text-brand-blue">:</span>
                      <span>{formatNum(tabData[activeTab].seconds)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button className="px-5 py-2.5 bg-slate-900/50 hover:bg-slate-900 border border-white/5 text-slate-400 hover:text-red-400 hover:border-red-500/20 text-xs font-bold uppercase tracking-wider rounded-xl transition-all">
                      Discard
                    </button>
                    
                    <button
                      onClick={handleRegister}
                      disabled={isRegistering || isRegistered || activeTab === "attended" || activeTab === "registered"}
                      className={`px-6 py-3 text-xs font-bold uppercase tracking-wider transition-all rounded-xl flex items-center gap-2 ${
                        isRegistered || activeTab === "registered" || activeTab === "attended"
                          ? "bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald font-extrabold"
                          : "bg-gradient-to-r from-brand-indigo to-brand-blue text-white shadow-lg shadow-brand-indigo/15 hover:shadow-brand-indigo/25 hover:translate-y-[-1px]"
                      }`}
                    >
                      {isRegistering ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          Processing...
                        </>
                      ) : (isRegistered || activeTab === "registered" || activeTab === "attended") ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          {activeTab === "attended" ? "Attended" : "Registered!"}
                        </>
                      ) : (
                        "Register Now"
                      )}
                    </button>

                    {(isRegistered || tabData[activeTab].workspaceAvailable) && (
                      <Link
                        href="/workspace"
                        className="px-5 py-3 bg-brand-purple/15 hover:bg-brand-purple/25 border border-brand-purple/20 text-brand-purple text-xs font-bold uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 shadow-lg shadow-brand-purple/5 hover:translate-y-[-1px]"
                      >
                        <Laptop className="h-4 w-4" />
                        Sprint Workspace
                      </Link>
                    )}
                  </div>

                </div>

              </div>
            </div>

            {/* PRIORITY 4: Expandable Advanced Analytics Accordion Pane */}
            <div className="rounded-2xl border border-white/5 bg-[#090f1d] overflow-hidden">
              <button
                onClick={() => setShowAdvancedAnalytics(!showAdvancedAnalytics)}
                className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-white/5 transition-all group"
              >
                <div className="flex items-center gap-2.5">
                  <Activity className="h-4 w-4 text-brand-purple group-hover:animate-pulse" />
                  <span className="text-[11px] font-extrabold text-slate-300 group-hover:text-white uppercase tracking-wider">
                    Reveal Predictive Skills Analytics
                  </span>
                </div>
                <ChevronRight className={`h-4 w-4 text-slate-500 group-hover:text-slate-300 transition-all ${
                  showAdvancedAnalytics ? "rotate-90 text-white" : ""
                }`} />
              </button>

              <AnimatePresence>
                {showAdvancedAnalytics && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1, transition: { duration: 0.25 } }}
                    exit={{ height: 0, opacity: 0 }}
                    className="border-t border-white/5"
                  >
                    <div className="p-6 space-y-6">
                      <div className="space-y-1">
                        <span className="text-[9px] font-extrabold text-brand-purple uppercase tracking-widest block">
                          AI Alignment Analytics
                        </span>
                        <p className="text-[10px] text-slate-500 font-semibold leading-relaxed">
                          Visual mapping of your local tech ecosystem expertise gap analysis against target requirements.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            <span>Frontend Alignment</span>
                            <span className="text-brand-blue">85% Match</span>
                          </div>
                          <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden">
                            <div className="h-full bg-brand-blue rounded-full shadow-[0_0_8px_rgba(59,130,246,0.6)]" style={{ width: "85%" }} />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            <span>Web3/Smart Contract</span>
                            <span className="text-brand-purple">60% Match</span>
                          </div>
                          <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden">
                            <div className="h-full bg-brand-purple rounded-full shadow-[0_0_8px_rgba(168,85,247,0.6)]" style={{ width: "60%" }} />
                          </div>
                        </div>
                      </div>

                      {/* Advice Alert Box */}
                      <div className="p-4 bg-[#0d1527]/80 border border-brand-indigo/20 text-brand-blue rounded-xl flex items-start gap-3 text-xs leading-relaxed font-semibold">
                        <Sparkles className="h-4.5 w-4.5 text-brand-purple flex-shrink-0 mt-0.5 animate-pulse" />
                        <span>
                          Skill gaps identified: Consider adding a backend systems or high-throughput ledger sprint to diversify your portfolio metrics before December.
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>

          {/* RIGHT COLUMN: SECONDARY UTILITY STAGE (Priority 3 Utility Systems) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* PRIORITY 3: Sync Status & Mini Weekly Calendar */}
            <div className="rounded-2xl p-6 border border-white/5 bg-[#090f1d] space-y-5 shadow-lg">
              
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Calendar Sync
                </span>
                <RefreshCw className={`h-4 w-4 text-slate-500 cursor-pointer hover:text-white transition-all ${
                  calendarConnected ? "animate-pulse" : ""
                }`} />
              </div>

              {/* Weekly Calendar representation */}
              <div className="space-y-4">
                <div className="grid grid-cols-7 gap-1.5 text-[9px] font-bold text-center text-slate-500">
                  {["M", "T", "W", "T", "F", "S", "S"].map((day, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div>{day}</div>
                      <div className={`h-6 rounded flex items-center justify-center font-mono ${
                        idx === 1 || idx === 3
                          ? "bg-brand-blue/20 border border-brand-blue text-brand-blue font-bold shadow-[0_0_8px_rgba(59,130,246,0.2)]"
                          : "bg-[#0b1020] border border-white/5 text-slate-600"
                      }`}>
                        {idx + 15}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">
                  {calendarConnected ? (
                    <>
                      <strong className="text-slate-200">Google Calendar</strong> connected. Kickoffs and hackathon milestones are automatically locked to your feed.
                    </>
                  ) : (
                    "Calendar disconnected. Real-time scheduling is currently paused."
                  )}
                </p>

                <button
                  onClick={() => setCalendarConnected(!calendarConnected)}
                  className="w-full py-2 bg-[#0c1223] hover:bg-[#131b34] text-[9px] font-extrabold uppercase tracking-wider text-slate-300 rounded-lg border border-white/10 transition-colors flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className={`h-3.5 w-3.5 ${calendarConnected ? "text-brand-blue" : "text-slate-500"}`} />
                  {calendarConnected ? "Manage Connection" : "Connect Calendar"}
                </button>
              </div>

            </div>

            {/* PRIORITY 3: Integrated Workspace Scratchpad Note */}
            <div className="rounded-2xl p-6 border border-white/5 bg-[#090f1d] space-y-4 shadow-lg relative group">
              <div className="absolute top-4 right-4 text-slate-500 group-hover:text-brand-blue transition-colors">
                <Edit3 className="h-3.5 w-3.5" />
              </div>
              
              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block border-b border-white/5 pb-3">
                  Scratchpad Note
                </span>
                
                <textarea
                  value={scratchpadText}
                  onChange={(e) => setScratchpadText(e.target.value)}
                  className="w-full h-32 bg-transparent text-[11px] text-slate-300 font-mono focus:outline-none resize-none leading-relaxed border-none scrollbar-none"
                  placeholder="Auto-saved local drafts..."
                />
              </div>

              <div className="text-[8px] text-slate-500 text-right mt-1.5 font-bold tracking-wider uppercase">
                * Cloud Synced
              </div>
            </div>

          </div>

        </div>

        {/* ─── PRIORITY 2: SUPPORTING OPPORTUNITIES & INSIGHTS (Horizontal Row) ─── */}
        <section className="space-y-6 pt-10 border-t border-white/5">
          <div className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Tailored Recommendations & Career Alignment Insights
            </h3>
            <p className="text-[10px] text-slate-500 font-semibold leading-relaxed">
              Quiet recommendations parsed and matched to your profile stacking metrics.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Card A */}
            <div className="rounded-2xl p-6 border border-white/5 bg-[#0c1223]/50 hover:border-brand-blue/20 hover:bg-[#0c1223] transition-all flex items-center justify-between gap-6 group">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald">
                    Registration Open
                  </span>
                  <span className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider">Virtual</span>
                </div>
                <h4 className="font-bold text-slate-200 text-sm tracking-wide group-hover:text-brand-blue transition-colors">
                  Google Cloud AI Buildathon
                </h4>
                <p className="text-[11px] text-slate-400 leading-relaxed font-normal">
                  Kickoff Nov 01 • Leverage Gemini models to build production-ready LLM pipelines.
                </p>
              </div>

              <Link
                href="/events/quantum-fintech-nexus"
                className="flex-shrink-0 px-4 py-2 bg-slate-900 border border-white/5 hover:border-brand-blue/35 text-[9px] font-extrabold uppercase tracking-wider text-brand-blue rounded-lg transition-all"
              >
                Inspect
              </Link>
            </div>

            {/* Card B */}
            <div className="rounded-2xl p-6 border border-white/5 bg-[#0c1223]/50 hover:border-brand-purple/20 hover:bg-[#0c1223] transition-all flex items-center justify-between gap-6 group">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded bg-brand-purple/10 border border-brand-purple/20 text-brand-purple">
                    Drafting Phase
                  </span>
                  <span className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider">London, UK</span>
                </div>
                <h4 className="font-bold text-slate-200 text-sm tracking-wide group-hover:text-brand-purple transition-colors">
                  ETHGlobal London
                </h4>
                <p className="text-[11px] text-slate-400 leading-relaxed font-normal">
                  Kickoff Feb 12 • Gather with top EVM developer teams. Focus on Layer 2 gas optimizations.
                </p>
              </div>

              <button className="flex-shrink-0 px-4 py-2 bg-slate-900 border border-white/5 hover:border-brand-purple/35 text-[9px] font-extrabold uppercase tracking-wider text-slate-300 hover:text-white rounded-lg transition-all">
                Add to Radar
              </button>
            </div>

          </div>
        </section>

      </div>
    </PortalLayout>
  );
}
