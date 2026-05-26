"use client";

import { useState, useEffect, useMemo } from "react";
import { 
  LayoutDashboard, 
  ShieldAlert, 
  Cpu, 
  Database, 
  Activity, 
  Users, 
  BarChart3, 
  Settings, 
  Radio, 
  FileText, 
  Brain, 
  Clock, 
  Check, 
  AlertTriangle, 
  Trash2, 
  Play, 
  Send, 
  Terminal, 
  ArrowRight, 
  Search, 
  Sparkles, 
  Plus, 
  RefreshCw, 
  SlidersHorizontal,
  Globe, 
  Lock, 
  Bell, 
  UserCheck, 
  Power, 
  Edit 
} from "lucide-react";
import Link from "next/link";

// ─────────────────────────────────────────────────────────────────────────────
// TYPES & INTERFACES
// ─────────────────────────────────────────────────────────────────────────────

interface ScraperJob {
  id: string;
  source: string;
  status: "active" | "failed" | "idle";
  collected: number;
  latency: number;
  reliability: number;
  lastScraped: string;
}

interface PendingEvent {
  id: string;
  title: string;
  organizer: string;
  source: string;
  tags: string[];
  qualityScore: number;
  matchScore: number;
  isDuplicate: boolean;
  isSpam: boolean;
  toxicityScore: number;
}

interface PartnerOrganizer {
  id: string;
  name: string;
  status: "verified" | "pending" | "suspended";
  eventsCount: number;
  avgEngagement: number;
  trustScore: number;
}

interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "organizer" | "developer";
  trustLevel: number;
  status: "active" | "suspended";
  activityCount: number;
}

interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  eventPreview?: {
    title: string;
    location: string;
    date: string;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT: ADMIN OPERATIONS CENTER
// ─────────────────────────────────────────────────────────────────────────────

export default function AdminCenter() {
  const [activeTab, setActiveTab] = useState<
    "control" | "moderation" | "scrapers" | "ai-ops" | "analytics" | "organizers" | "users" | "status" | "cms" | "assistant"
  >("control");

  const [toast, setToast] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  // ───────────────────────────────────────────────────────────────────────────
  // STATE DEFINITIONS
  // ───────────────────────────────────────────────────────────────────────────
  
  // 1. Scraper State
  const [scrapers, setScrapers] = useState<ScraperJob[]>([
    { id: "scr-1", source: "Meetup.com Pune", status: "active", collected: 142, latency: 120, reliability: 98, lastScraped: "Just now" },
    { id: "scr-2", source: "Devpost Global", status: "idle", collected: 84, latency: 240, reliability: 95, lastScraped: "4 mins ago" },
    { id: "scr-3", source: "Eventbrite Pune", status: "failed", collected: 0, latency: 0, reliability: 45, lastScraped: "2 hours ago" },
    { id: "scr-4", source: "Luma Tech Feeds", status: "active", collected: 67, latency: 95, reliability: 99, lastScraped: "Just now" }
  ]);

  // 2. Moderation State
  const [pendingEvents, setPendingEvents] = useState<PendingEvent[]>([
    { id: "mod-1", title: "Quantum FinTech Nexus 2024", organizer: "GlobalTech Innovations", source: "Eventbrite", tags: ["Solidity", "Rust"], qualityScore: 94, matchScore: 98, isDuplicate: false, isSpam: false, toxicityScore: 2 },
    { id: "mod-2", title: "Solana Hyperdrive Pune Track", organizer: "Solana Foundation Pune", source: "Devpost", tags: ["Web3", "Anchor"], qualityScore: 88, matchScore: 92, isDuplicate: true, isSpam: false, toxicityScore: 1 },
    { id: "mod-3", title: "Free Crypto Tokens Hack", organizer: "Unknown Organizer", source: "Scraped Feed", tags: ["Crypto"], qualityScore: 12, matchScore: 15, isDuplicate: false, isSpam: true, toxicityScore: 45 }
  ]);

  // 3. AI parameters weights state
  const [recsAccuracy, setRecsAccuracy] = useState(94);
  const [searchRelevance, setSearchRelevance] = useState(88);
  const [coldStartScore, setColdStartScore] = useState(82);

  // 4. Organizer CRM state
  const [organizers, setOrganizers] = useState<PartnerOrganizer[]>([
    { id: "org-1", name: "COEP Computer Society", status: "verified", eventsCount: 14, avgEngagement: 820, trustScore: 98 },
    { id: "org-2", name: "Pune AI Tinkerers", status: "verified", eventsCount: 8, avgEngagement: 650, trustScore: 95 },
    { id: "org-3", name: "Crypto Pune Group", status: "pending", eventsCount: 2, avgEngagement: 120, trustScore: 60 }
  ]);

  // 5. User admin state
  const [userQuery, setUserQuery] = useState("");
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>([
    { id: "usr-1", name: "Alex Chen", email: "alex@node.local", role: "developer", trustLevel: 96, status: "active", activityCount: 342 },
    { id: "usr-2", name: "Sarah Jenkins", email: "sarah@node.local", role: "organizer", trustLevel: 98, status: "active", activityCount: 124 },
    { id: "usr-3", name: "Spammy User", email: "spam@node.local", role: "developer", trustLevel: 12, status: "suspended", activityCount: 12 }
  ]);

  const filteredUsers = useMemo(() => {
    return systemUsers.filter(u => 
      u.name.toLowerCase().includes(userQuery.toLowerCase()) || 
      u.email.toLowerCase().includes(userQuery.toLowerCase())
    );
  }, [systemUsers, userQuery]);

  // 6. CMS banner state
  const [bannerText, setBannerText] = useState("Discover Pune's Best deep tech hackathons and local tech events!");

  // 7. AI Chat assistant memory state
  const [chatInput, setChatInput] = useState("");
  const [chatLog, setChatLog] = useState<ChatMessage[]>([
    { id: "msg-1", sender: "ai", text: "System operations assistant online. How can I refine Pune developer recommendations?" }
  ]);

  // ───────────────────────────────────────────────────────────────────────────
  // PIPELINE ACTIONS
  // ───────────────────────────────────────────────────────────────────────────

  const handleRunScraper = (id: string) => {
    setScrapers(prev => prev.map(s => s.id === id ? { ...s, status: "active", lastScraped: "Just now" } : s));
    triggerToast("Initiated scraper fetch pipeline.");
  };

  const handleStopScraper = (id: string) => {
    setScrapers(prev => prev.map(s => s.id === id ? { ...s, status: "idle" } : s));
    triggerToast("Scraper halted.");
  };

  const handleApproveEvent = (id: string) => {
    setPendingEvents(prev => prev.filter(e => e.id !== id));
    triggerToast("Event successfully published to discover feed.");
  };

  const handleRejectEvent = (id: string) => {
    setPendingEvents(prev => prev.filter(e => e.id !== id));
    triggerToast("Suspicious event discarded.");
  };

  const handleRetrainAI = () => {
    triggerToast("Retraining ML embeddings... Funnel analysis running.");
    setTimeout(() => {
      setRecsAccuracy(96);
      setSearchRelevance(91);
      triggerToast("Model weights optimized!");
    }, 1500);
  };

  const handleVerifyOrganizer = (id: string) => {
    setOrganizers(prev => prev.map(o => o.id === id ? { ...o, status: "verified", trustScore: 95 } : o));
    triggerToast("Organizer status verified.");
  };

  const handleSuspendUser = (id: string) => {
    setSystemUsers(prev => prev.map(u => u.id === id ? { ...u, status: "suspended" } : u));
    triggerToast("User credentials suspended.");
  };

  const handleActivateUser = (id: string) => {
    setSystemUsers(prev => prev.map(u => u.id === id ? { ...u, status: "active" } : u));
    triggerToast("User status restored.");
  };

  const handleSaveCMS = () => {
    triggerToast("CMS layout changes cached.");
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (chatInput.trim() === "") return;

    const userMsg: ChatMessage = { id: `chat-${Date.now()}`, sender: "user", text: chatInput };
    setChatLog(prev => [...prev, userMsg]);
    setChatInput("");

    setTimeout(() => {
      let aiText = "Evaluating local vector models... Suggesting active Kothrud AI node.";
      let eventSuggestion = undefined;

      if (chatInput.toLowerCase().includes("kothrud")) {
        aiText = "Identified 1 high-alignment AI summit near Kothrud this weekend.";
        eventSuggestion = {
          title: "Kothrud AI Innovators Summit",
          location: "Kothrud Tech Space",
          date: "Oct 15 - 17, 2024"
        };
      }

      const aiMsg: ChatMessage = { id: `chat-${Date.now() + 1}`, sender: "ai", text: aiText, eventPreview: eventSuggestion };
      setChatLog(prev => [...prev, aiMsg]);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-[#0B1020] text-[#F8FAFC] flex overflow-hidden">
      
      {/* 1. ENTERPRISE ADMIN NAVIGATION SIDEBAR */}
      <aside className="hidden lg:flex w-64 border-r border-white/5 bg-[#121826] flex-col justify-between p-6 shrink-0 select-none">
        <div className="space-y-8">
          
          {/* Logo & Operational Phase */}
          <div className="space-y-2">
            <Link href="/dashboard" className="flex items-center gap-2.5 group">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-brand-blue to-brand-purple p-[1px]">
                <div className="flex h-full w-full items-center justify-center rounded-[7px] bg-[#0B1020] text-brand-blue group-hover:text-white transition-colors duration-200">
                  <Cpu className="h-4.5 w-4.5 animate-pulse" />
                </div>
              </div>
              <span className="font-extrabold tracking-tight text-white group-hover:text-brand-blue transition-colors">
                HackTrack Ops
              </span>
            </Link>
            <div className="text-[9px] font-bold text-brand-purple bg-brand-purple/10 border border-brand-purple/20 px-3 py-1 rounded-full uppercase tracking-wider block text-center">
              AI Ops Control Panel
            </div>
          </div>

          {/* Sidebar Menu Items */}
          <nav className="space-y-1">
            {[
              { id: "control", label: "Control Center", icon: LayoutDashboard },
              { id: "moderation", label: "Moderation Queue", icon: ShieldAlert },
              { id: "scrapers", label: "Scraper Monitor", icon: Radio },
              { id: "ai-ops", label: "AI & ML Ops", icon: Brain },
              { id: "analytics", label: "Analytics Hub", icon: BarChart3 },
              { id: "organizers", label: "Organizer CRM", icon: UserCheck },
              { id: "users", label: "User Accounts", icon: Users },
              { id: "status", label: "System Health", icon: Activity },
              { id: "cms", label: "Headless CMS", icon: FileText },
              { id: "assistant", label: "AI Chat Console", icon: Sparkles }
            ].map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => setActiveTab(link.id as any)}
                  className={`flex w-full items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                    isActive 
                      ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10 font-bold" 
                      : "text-[#94A3B8] hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className={`h-4.5 w-4.5 ${isActive ? "text-brand-blue" : "text-[#94A3B8]"}`} />
                  {link.label}
                </button>
              );
            })}
          </nav>

        </div>

        {/* Bottom control links */}
        <div className="space-y-4 pt-6 border-t border-white/5">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-white hover:bg-white/5 transition-all"
          >
            <ArrowRight className="h-4.5 w-4.5 text-slate-500 rotate-180" />
            Exit Operations
          </Link>
        </div>
      </aside>

      {/* 2. MAIN OBSERVE GRID SPACE */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8 relative">
        
        {/* ===================================================================== */}
        {/* VIEW 1: ADMIN CONTROL CENTER */}
        {/* ===================================================================== */}
        {activeTab === "control" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">Admin Control Center</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Centralized operational dashboard for the entire HackTrack ecosystem.
                </p>
              </div>

              <button className="px-3.5 py-2 bg-slate-900 border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-wider text-slate-300 rounded-lg flex items-center gap-1.5 transition-colors">
                <RefreshCw className="h-3.5 w-3.5" />
                Live Feed
              </button>
            </div>

            {/* Top metrics dashboard */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: "Total Events", val: "482", sub: "+12 Scraped Today", trend: "up" },
                { label: "Active Users", val: "12.8k", sub: "850 Active Now", trend: "up" },
                { label: "Recommendation CTR", val: "4.8%", sub: "+0.4% last week", trend: "up" },
                { label: "AI Model Health", val: "99.8%", sub: "Embeddings Optimized", trend: "neutral" }
              ].map((m, idx) => (
                <div key={idx} className="glass-panel rounded-2xl p-5 border border-white/5 space-y-2 relative bg-gradient-to-b from-[#161F33] to-[#0B1020]">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#94A3B8] block">
                    {m.label}
                  </span>
                  <div className="text-3xl font-mono font-extrabold text-white">
                    {m.val}
                  </div>
                  <span className="text-[9px] font-bold text-brand-emerald block">
                    {m.sub}
                  </span>
                </div>
              ))}
            </div>

            {/* Platform overview grids */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Event Ingestion matrix heatmap */}
              <div className="lg:col-span-8 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96">
                <div className="flex justify-between items-center border-b border-white/5 pb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Ecosystem Ingestion Heatmap
                  </span>
                  <span className="text-[9px] font-bold text-slate-500 uppercase">
                    Scrapers Active
                  </span>
                </div>

                {/* visual heatmap */}
                <div className="flex-1 flex flex-col justify-between py-6 min-h-0">
                  <div className="grid grid-cols-7 gap-2 h-full text-center">
                    {Array.from({ length: 28 }).map((_, idx) => {
                      const randVal = Math.floor(Math.sin(idx) * 40) + 50;
                      const bgStyle = randVal >= 75
                        ? "bg-brand-purple/40 text-white border-brand-purple/20"
                        : randVal >= 55
                          ? "bg-brand-blue/30 text-brand-blue border-brand-blue/20"
                          : "bg-slate-900 text-slate-500 border-white/5";
                      return (
                        <div
                          key={idx}
                          className={`rounded-lg border flex items-center justify-center text-[9px] font-mono transition-all hover:scale-105 ${bgStyle}`}
                        >
                          {randVal}%
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="text-[9px] text-[#94A3B8] font-medium tracking-wide text-center">
                  * Visualizing active ingestion queue density logs across 28 server nodes.
                </div>
              </div>

              {/* Right live activity alerts sidebar */}
              <div className="lg:col-span-4 glass-panel rounded-2xl p-6 border border-white/5 space-y-4 h-96 flex flex-col justify-between">
                
                <div className="space-y-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2 block">
                    Failed Jobs & Warnings
                  </span>

                  <div className="space-y-3">
                    <div className="p-3 bg-red-950/20 border border-red-500/20 text-red-400 rounded-xl text-[10px] leading-relaxed flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                      <div>
                        <strong>Scraper Failed:</strong> Eventbrite parser failed due to rate limit threshold constraints.
                      </div>
                    </div>

                    <div className="p-3 bg-yellow-950/20 border border-yellow-500/20 text-yellow-400 rounded-xl text-[10px] leading-relaxed flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                      <div>
                        <strong>Duplicate Queue:</strong> AI detected high-confidence duplicates in Pune Web3 feeds.
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab("moderation")}
                  className="w-full py-2 bg-slate-900 border border-white/10 hover:border-brand-blue/30 text-[9px] font-bold uppercase tracking-wider text-slate-300 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  Open Moderation Queue
                </button>

              </div>

            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 2: EVENT MODERATION PANEL */}
        {/* ===================================================================== */}
        {activeTab === "moderation" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">Event Moderation Panel</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Review, verify, moderate, and manage all platform events.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {pendingEvents.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 border border-dashed border-white/5 rounded-2xl bg-[#161F33]/20">
                  <Check className="h-8 w-8 text-brand-emerald mb-3" />
                  <p className="text-slate-400 text-sm font-semibold tracking-wide">Moderation queue cleared</p>
                </div>
              ) : (
                pendingEvents.map((event) => (
                  <div
                    key={event.id}
                    className={`glass-panel rounded-2xl p-6 border transition-all duration-300 relative flex flex-col md:flex-row justify-between gap-6 ${
                      event.isSpam ? "border-red-500/20 bg-red-950/5" : "border-white/5"
                    }`}
                  >
                    
                    <div className="flex-1 space-y-4">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                          Pending Approval
                        </span>
                        <span className="text-[9px] text-[#94A3B8] font-semibold">Source: {event.source}</span>
                        {event.isDuplicate && (
                          <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-yellow-950/40 border border-yellow-500/20 text-yellow-400 animate-pulse">
                            Duplicate Detected
                          </span>
                        )}
                        {event.isSpam && (
                          <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-red-950/40 border border-red-500/20 text-red-400 animate-pulse">
                            Toxicity Risk
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <h4 className="text-base font-bold text-slate-100">{event.title}</h4>
                        <p className="text-xs text-[#94A3B8] font-semibold">Hosted by {event.organizer}</p>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {event.tags.map((tag) => (
                          <span key={tag} className="text-[9px] bg-slate-900 border border-white/5 text-slate-300 font-mono px-2 py-0.5 rounded">
                            {tag}
                          </span>
                        ))}
                      </div>

                      {/* AI moderation indices */}
                      <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/5 text-[10px] font-semibold text-[#94A3B8]">
                        <div className="space-y-0.5">
                          <span className="text-[8px] uppercase text-slate-500 block">AI Quality Score</span>
                          <span className="text-slate-200 font-mono">{event.qualityScore}%</span>
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-[8px] uppercase text-slate-500 block">AI Match Align</span>
                          <span className="text-brand-purple font-mono">{event.matchScore}%</span>
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-[8px] uppercase text-slate-500 block">Spam Index</span>
                          <span className="text-red-400 font-mono">{event.toxicityScore}%</span>
                        </div>
                      </div>

                    </div>

                    {/* Moderation Actions */}
                    <div className="flex md:flex-col justify-end gap-3 flex-shrink-0 pt-4 md:pt-0 border-t md:border-t-0 border-white/5">
                      <button
                        onClick={() => handleApproveEvent(event.id)}
                        className="px-4 py-2.5 bg-brand-emerald/10 border border-brand-emerald/20 hover:bg-brand-emerald/20 text-brand-emerald text-xs font-bold uppercase tracking-wider rounded-lg transition-all"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleRejectEvent(event.id)}
                        className="px-4 py-2.5 bg-red-950 border border-red-500/20 text-red-400 hover:text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-all"
                      >
                        Reject
                      </button>
                    </div>

                  </div>
                ))
              )}
            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 3: SCRAPER MONITORING DASHBOARD */}
        {/* ===================================================================== */}
        {activeTab === "scrapers" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">Scraper Monitoring Dashboard</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Real-time scraper infrastructure and pipeline proxy diagnostics.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {scrapers.map((s) => {
                const isActive = s.status === "active";
                const isFailed = s.status === "failed";
                return (
                  <div key={s.id} className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
                    
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-slate-100">{s.source}</h4>
                        <span className="text-[9px] text-[#94A3B8] font-semibold">Uptime latency: {s.latency}ms</span>
                      </div>

                      {/* Live status indicators */}
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                        isActive
                          ? "bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald"
                          : isFailed
                            ? "bg-red-950/40 border border-red-500/20 text-red-400"
                            : "bg-slate-900 border-white/5 text-[#94A3B8]"
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${
                          isActive
                            ? "bg-brand-emerald animate-pulse"
                            : isFailed
                              ? "bg-red animate-ping"
                              : "bg-slate-500"
                        }`} />
                        {s.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-4 text-[10px] font-semibold text-[#94A3B8] border-t border-white/5 pt-3">
                      <div className="space-y-0.5">
                        <span className="text-[8px] uppercase text-slate-500 block">Collected Assets</span>
                        <span className="text-slate-100 font-mono">{s.collected}</span>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[8px] uppercase text-slate-500 block">Reliability Index</span>
                        <span className="text-brand-blue font-mono">{s.reliability}%</span>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[8px] uppercase text-slate-500 block">Last Run</span>
                        <span className="text-slate-300 font-mono">{s.lastScraped}</span>
                      </div>
                    </div>

                    {/* Scraper controls */}
                    <div className="pt-2 border-t border-white/5 flex items-center justify-end gap-3">
                      {isActive ? (
                        <button
                          onClick={() => handleStopScraper(s.id)}
                          className="px-3.5 py-2 bg-slate-900 border border-white/5 text-slate-400 hover:text-white text-[9px] font-bold uppercase tracking-wider rounded-lg flex items-center gap-1.5"
                        >
                          <Power className="h-3.5 w-3.5" />
                          Halt Scraper
                        </button>
                      ) : (
                        <button
                          onClick={() => handleRunScraper(s.id)}
                          className="px-3.5 py-2 bg-gradient-to-r from-brand-indigo to-brand-blue text-white text-[9px] font-bold uppercase tracking-wider rounded-lg flex items-center gap-1.5 shadow-md shadow-brand-indigo/15"
                        >
                          <Play className="h-3.5 w-3.5 fill-white" />
                          Run Now
                        </button>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 4: AI OPERATIONS PANEL */}
        {/* ===================================================================== */}
        {activeTab === "ai-ops" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">AI Operations Panel</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Manage recommendation systems, embeddings, and AI intelligence infrastructure.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              
              {/* ML model metrics stats */}
              <div className="lg:col-span-8 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96">
                <div className="flex justify-between items-center border-b border-white/5 pb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Embedding Quality & Funnel CTR
                  </span>
                  <button className="text-[9px] font-bold uppercase text-brand-blue">
                    Model: Hack-Vector-v4
                  </button>
                </div>

                <div className="flex-1 flex items-end justify-between px-6 pt-10 pb-6 relative min-h-0">
                  <div className="absolute inset-x-0 top-1/4 border-t border-white/5 pointer-events-none" />
                  <div className="absolute inset-x-0 top-2/4 border-t border-white/5 pointer-events-none" />
                  <div className="absolute inset-x-0 top-3/4 border-t border-white/5 pointer-events-none" />

                  {[
                    { label: "CTR Rank", val: 82 },
                    { label: "Search Rel", val: searchRelevance },
                    { label: "Embedding Qual", val: recsAccuracy },
                    { label: "Cold Start", val: coldStartScore }
                  ].map((bar, idx) => (
                    <div key={idx} className="flex flex-col items-center gap-3 w-20 relative">
                      <div className="h-40 flex items-end">
                        <div
                          className="w-5 bg-gradient-to-t from-brand-indigo to-brand-purple rounded-t-sm shadow-[0_0_8px_rgba(168,85,247,0.3)]"
                          style={{ height: `${bar.val}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 text-center uppercase tracking-wide">
                        {bar.label}
                      </span>
                    </div>
                  ))}
                </div>

              </div>

              {/* Model controls widget */}
              <div className="lg:col-span-4 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96 bg-gradient-to-br from-[#161F33] to-[#0B1020]">
                <div className="space-y-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2.5 block">
                    AI Pipeline Control
                  </span>

                  <p className="text-[10px] text-slate-500 font-semibold leading-relaxed">
                    Force rebuilding user recommendations or adjust feature importance parameters across the indexing cluster.
                  </p>

                  <div className="space-y-3 pt-2">
                    <button
                      onClick={handleRetrainAI}
                      className="w-full py-2.5 bg-slate-900 border border-white/10 hover:border-brand-purple/30 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all"
                    >
                      Retrain Recommendation Models
                    </button>
                    <button
                      onClick={() => {
                        setColdStartScore(90);
                        triggerToast("Embedding indexing completed.");
                      }}
                      className="w-full py-2.5 bg-slate-900 border border-white/10 hover:border-brand-blue/30 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all"
                    >
                      Re-Index User Vector Embeddings
                    </button>
                  </div>
                </div>

                <div className="text-[9px] font-semibold text-slate-500 text-center">
                  * Accuracy: {recsAccuracy}% // Relevance: {searchRelevance}%
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 5: ANALYTICS OPERATIONS HUB */}
        {/* ===================================================================== */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">Analytics Operations Hub</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Ecosystem demographics, search queries analysis, and college participations.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { title: "User Retention Rate", val: "84.2%", sub: "Industry standard: 60%" },
                { title: "Avg Commute Target", val: "22 mins", sub: "Pune region average" },
                { title: "Primary Active Zone", val: "Hinjewadi", sub: "Baner/Kothrud trending" }
              ].map((m, idx) => (
                <div key={idx} className="glass-panel rounded-2xl p-5 border border-white/5 space-y-2">
                  <span className="text-xs font-bold uppercase text-slate-400 block">{m.title}</span>
                  <div className="text-2xl font-mono font-extrabold text-white">{m.val}</div>
                  <span className="text-[10px] text-slate-500 font-medium block">{m.sub}</span>
                </div>
              ))}
            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 6: ORGANIZER MANAGEMENT PANEL */}
        {/* ===================================================================== */}
        {activeTab === "organizers" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">Organizer Management Panel</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Manage verified organizers, platform partners, and trust scores.
                </p>
              </div>
            </div>

            <div className="glass-panel rounded-2xl border border-white/5 overflow-hidden">
              <div className="p-6 border-b border-white/5 flex justify-between items-center">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Verified Organizers Directory</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/5 bg-[#121826] text-slate-400 font-bold uppercase tracking-wider">
                      <th className="p-4">Organizer Name</th>
                      <th className="p-4">Hosted Events</th>
                      <th className="p-4">Avg Engagement</th>
                      <th className="p-4">Trust Score</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {organizers.map((o) => (
                      <tr key={o.id} className="border-b border-white/5 hover:bg-white/5 transition-all text-[#94A3B8]">
                        <td className="p-4 font-bold text-white">{o.name}</td>
                        <td className="p-4">{o.eventsCount} events</td>
                        <td className="p-4">{o.avgEngagement} active devs</td>
                        <td className="p-4 text-brand-blue font-mono font-bold">{o.trustScore}%</td>
                        <td className="p-4">
                          <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            o.status === "verified"
                              ? "bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald"
                              : "bg-yellow-950/40 border border-yellow-500/20 text-yellow-400"
                          }`}>
                            {o.status}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          {o.status === "pending" && (
                            <button
                              onClick={() => handleVerifyOrganizer(o.id)}
                              className="px-3 py-1.5 bg-slate-900 border border-white/5 hover:border-brand-emerald/30 text-brand-emerald text-[10px] font-bold uppercase tracking-wider rounded"
                            >
                              Verify
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 7: USER MANAGEMENT PANEL */}
        {/* ===================================================================== */}
        {activeTab === "users" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">User Management Panel</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Ecosystem-wide user search, permissions, bans, and suspension administration logs.
                </p>
              </div>
            </div>

            {/* User Search Bar */}
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search user accounts by name or email..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none text-xs font-semibold"
              />
            </div>

            {/* Users lists directory */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredUsers.map((user) => {
                const isActive = user.status === "active";
                return (
                  <div key={user.id} className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-slate-100">{user.name}</h4>
                        <p className="text-[10px] text-slate-500 font-mono font-medium">{user.email}</p>
                      </div>

                      <span className={`px-2.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                        isActive
                          ? "bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald"
                          : "bg-red-950/40 border border-red-500/20 text-red-400"
                      }`}>
                        {user.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-4 text-[10px] font-semibold text-[#94A3B8] border-t border-white/5 pt-3">
                      <div className="space-y-0.5">
                        <span className="text-[8px] uppercase text-slate-500 block">Trust score</span>
                        <span className="text-slate-100 font-mono">{user.trustLevel}%</span>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[8px] uppercase text-slate-500 block">Activity Count</span>
                        <span className="text-brand-blue font-mono">{user.activityCount} actions</span>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[8px] uppercase text-slate-500 block">Role</span>
                        <span className="text-slate-300 font-mono capitalize">{user.role}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-2 border-t border-white/5 flex items-center justify-end gap-3">
                      {isActive ? (
                        <button
                          onClick={() => handleSuspendUser(user.id)}
                          className="px-3.5 py-2 bg-slate-900 border border-white/5 hover:border-red-500/20 text-red-400 hover:text-white text-[9px] font-bold uppercase tracking-wider rounded-lg transition-colors"
                        >
                          Suspend User
                        </button>
                      ) : (
                        <button
                          onClick={() => handleActivateUser(user.id)}
                          className="px-3 py-2 bg-[#090f1d] border border-white/5 hover:border-brand-emerald/30 text-brand-emerald text-[9px] font-bold uppercase tracking-wider rounded-lg transition-colors"
                        >
                          Activate Account
                        </button>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 8: SYSTEM STATUS PAGE */}
        {/* ===================================================================== */}
        {activeTab === "status" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">System Observability Uptime</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Infrastructure status metrics, worker queues, and Elasticsearch cluster utilization logs.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Infrastructure details */}
              <div className="lg:col-span-8 glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2 block">
                  Cluster Status Metrics
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: "API Ingress Latency", val: "42ms", stat: "operational" },
                    { label: "Elasticsearch Indexing", val: "99.98% Uptime", stat: "operational" },
                    { label: "Redis Caching Layers", val: "220 MB / 1GB", stat: "operational" },
                    { label: "Async Ingestion worker", val: "Worker 02 Active", stat: "operational" }
                  ].map((sys, idx) => (
                    <div key={idx} className="p-4 bg-[#121826] border border-white/5 rounded-xl flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[9px] uppercase font-bold text-slate-500 block">{sys.label}</span>
                        <h4 className="text-xs font-bold text-slate-200">{sys.val}</h4>
                      </div>
                      <span className="h-2 w-2 rounded-full bg-brand-emerald shadow-[0_0_8px_rgba(34,197,94,0.8)] animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Ingress traffic observability visual logs */}
              <div className="lg:col-span-4 glass-panel rounded-2xl p-6 border border-white/5 space-y-4 h-56 flex flex-col justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2 block">
                  Ingress Observability Logs
                </span>
                
                {/* terminal mockup */}
                <div className="flex-1 bg-[#04060c] border border-white/5 rounded-xl p-3 font-mono text-[9px] text-[#94A3B8] overflow-y-auto leading-relaxed shadow-inner">
                  <div>[SYS] Elasticsearch mapping refresh: completed.</div>
                  <div>[SYS] Ingress worker pipeline queue check: 0 active.</div>
                  <div>[SYS] Recommendation CTR optimize model re-run...</div>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 9: CONTENT MANAGEMENT SYSTEM */}
        {/* ===================================================================== */}
        {activeTab === "cms" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">Headless CMS Editor</h2>
                <p className="text-xs font-semibold text-[#94A3B8] tracking-wide">
                  Manage homepage banners, Announcements, and featured opportunity spotlights.
                </p>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-6 max-w-3xl">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2 block">
                Manage Banners
              </span>

              <div className="space-y-4">
                
                {/* Input banner */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">
                    Homepage Banner Text
                  </label>
                  <input
                    type="text"
                    value={bannerText}
                    onChange={(e) => setBannerText(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 focus:outline-none text-xs font-semibold"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setBannerText("Discover Pune's Best deep tech hackathons and local tech events!")}
                    className="px-4 py-2 bg-slate-900 border border-white/5 text-slate-400 hover:text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors"
                  >
                    Reset
                  </button>
                  <button
                    onClick={handleSaveCMS}
                    className="px-4 py-2 bg-gradient-to-r from-brand-indigo to-brand-blue text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-md shadow-brand-indigo/15"
                  >
                    Publish Changes
                  </button>
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 10: AI CHAT ASSISTANT PAGE */}
        {/* ===================================================================== */}
        {activeTab === "assistant" && (
          <div className="space-y-6 max-w-4xl h-[calc(100vh-8rem)] flex flex-col justify-between">
            
            {/* Title */}
            <div className="border-b border-white/5 pb-3 flex-shrink-0">
              <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                <Sparkles className="h-5.5 w-5.5 text-brand-purple" />
                AI Operations Console
              </h2>
              <p className="text-xs font-semibold text-[#94A3B8] tracking-wide mt-0.5">
                Conversational AI-powered event discovery routing and catalog query simulations.
              </p>
            </div>

            {/* Scrolling Chat logs */}
            <div className="flex-1 overflow-y-auto space-y-4 py-4 pr-1 scrollbar-none min-h-0">
              {chatLog.map((chat) => {
                const isAi = chat.sender === "ai";
                return (
                  <div
                    key={chat.id}
                    className={`flex gap-3 max-w-2xl ${isAi ? "mr-auto text-left" : "ml-auto flex-row-reverse text-right"}`}
                  >
                    {/* Avatar icon */}
                    <div className={`h-8 w-8 rounded-full flex-shrink-0 flex items-center justify-center border ${
                      isAi 
                        ? "bg-brand-purple/10 border-brand-purple/20 text-brand-purple shadow-[0_0_8px_rgba(139,92,246,0.15)]" 
                        : "bg-brand-blue/15 border-brand-blue/30 text-brand-blue"
                    }`}>
                      {isAi ? <Sparkles className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                    </div>

                    <div className="space-y-2">
                      <div className={`rounded-2xl p-4 text-xs font-semibold leading-relaxed border ${
                        isAi 
                          ? "bg-[#121826]/70 border-white/5 text-slate-300" 
                          : "bg-gradient-to-r from-brand-indigo to-brand-blue border-brand-indigo/10 text-white shadow-md shadow-brand-indigo/10"
                      }`}>
                        {chat.text}
                      </div>

                      {/* Attached Event Preview Card for mock-succeeding loops */}
                      {chat.eventPreview && (
                        <div className="glass-panel rounded-xl p-4 border border-white/5 max-w-sm space-y-2 bg-[#090e19] text-left">
                          <span className="text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald">
                            AI Matches Found
                          </span>
                          <h4 className="text-xs font-bold text-slate-200 tracking-wide">
                            {chat.eventPreview.title}
                          </h4>
                          <p className="text-[9px] text-[#94A3B8] font-semibold">{chat.eventPreview.location} • {chat.eventPreview.date}</p>
                          <div className="flex justify-end pt-1">
                            <Link
                              href="/events/quantum-fintech-nexus"
                              className="text-[8px] font-bold uppercase tracking-widest text-brand-blue hover:underline"
                            >
                              Explore Now →
                            </Link>
                          </div>
                        </div>
                      )}

                    </div>

                  </div>
                );
              })}
            </div>

            {/* Quick action query prompt suggestions */}
            <div className="flex-shrink-0 pt-4 border-t border-white/5 space-y-3">
              
              <div className="flex flex-wrap gap-2 text-[9px] font-bold uppercase tracking-wider text-slate-500 select-none">
                <span className="mr-1 mt-1">Suggested prompts:</span>
                {[
                  "Find AI hackathons near Kothrud this weekend",
                  "Recommend cybersecurity workshops for beginners",
                  "What events improve my resume most?"
                ].map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => setChatInput(prompt)}
                    className="px-3 py-1 bg-slate-900 border border-white/5 hover:border-brand-blue/30 text-slate-400 hover:text-white rounded-lg transition-colors"
                  >
                    "{prompt}"
                  </button>
                ))}
              </div>

              {/* Chat Send Input Box */}
              <form onSubmit={handleSendChat} className="flex bg-[#090f1d] border border-white/5 rounded-xl px-4 py-2.5 items-center justify-between">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask system operations assistant..."
                  className="flex-1 bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none text-xs font-semibold"
                />
                <button
                  type="submit"
                  disabled={chatInput.trim() === ""}
                  className="ml-3 p-2 bg-[#121826] border border-white/5 hover:border-brand-purple/40 text-slate-400 hover:text-white rounded-lg disabled:opacity-30 transition-all flex items-center justify-center"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>

            </div>

          </div>
        )}

      </main>

      {/* Simulated Toast Notification popup */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl bg-brand-indigo/10 border border-brand-indigo/30 text-brand-blue text-xs font-bold uppercase tracking-wider shadow-lg shadow-brand-indigo/5 flex items-center gap-2 animate-bounce">
          <Check className="h-4.5 w-4.5" />
          {toast}
        </div>
      )}

    </div>
  );
}
