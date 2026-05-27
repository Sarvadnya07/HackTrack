"use client";

import Link from "next/link";
import { 
  LayoutDashboard, 
  BarChart, 
  Map, 
  Layers, 
  FolderOpen, 
  Settings, 
  Plus, 
  Search, 
  Bell, 
  Bookmark, 
  Sparkles, 
  PenTool, 
  Share2, 
  Play, 
  Bot, 
  Send, 
  FileText, 
  Radio, 
  FileCode,
  ArrowLeft,
  ChevronRight,
  RotateCw,
  TrendingUp,
  Cpu
} from "lucide-react";
import { useState, useEffect } from "react";

interface Slide {
  id: number;
  title: string;
  subtitle: string;
  canvasTitle: string;
  canvasBold: string;
  canvasHighlight: string;
  canvasEnd: string;
  speakerNotes: string;
  isGenerating?: boolean;
}

export default function Workspace() {
  const [activeSlideId, setActiveSlideId] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [copilotInput, setCopilotInput] = useState("");
  const [chatMessages, setChatMessages] = useState([
    {
      sender: "copilot",
      text: "I noticed your 'Problem' slide is text-heavy. Would you like me to convert those bullet points into an infographic showing money flow bottlenecks?"
    }
  ]);
  const [activeSidebarItem, setActiveSidebarItem] = useState("Roadmaps");

  // Slides data corresponding to screenshot & progressive state
  const [slides, setSlides] = useState<Slide[]>([
    {
      id: 1,
      title: "1. The Problem",
      subtitle: "Legacy banking friction costs...",
      canvasTitle: "The Problem:",
      canvasBold: "Legacy friction",
      canvasHighlight: "costs B2B $2T",
      canvasEnd: "annually.",
      speakerNotes: "When we speak to CFOs, their biggest pain point isn't software—it's liquidity. By highlighting the $2T tied up in slow settlement, we anchor the problem in an undeniable, massive market inefficiency before introducing our blockchain solution on the next slide.",
      isGenerating: false
    },
    {
      id: 2,
      title: "2. Solution (Active)",
      subtitle: "Instant developer settlement rails",
      canvasTitle: "The Solution:",
      canvasBold: "Developer-first rails",
      canvasHighlight: "bypass legacy networks",
      canvasEnd: "completely.",
      speakerNotes: "Here we transition to the actual technology stack. We need to emphasize that our solution sits directly in the developer flow, enabling near-instantaneous transfers with smart contract escrows.",
      isGenerating: false
    },
    {
      id: 3,
      title: "3. Market Size",
      subtitle: "TAM/SAM calculation charts",
      canvasTitle: "Market Size:",
      canvasBold: "Addressable developer spend",
      canvasHighlight: "exceeds $50B",
      canvasEnd: "across Indian hubs.",
      speakerNotes: "Focus the slide on the TAM, SAM, and SOM. Indian tech hubs like Pune, Bangalore, and Hyderabad alone represent over $50B in addressable developers and operational friction.",
      isGenerating: false
    },
    {
      id: 4,
      title: "4. Financial Projections",
      subtitle: "Pulsing growth projections...",
      canvasTitle: "Projections:",
      canvasBold: "Scaling velocity reaches",
      canvasHighlight: "$10M ARR",
      canvasEnd: "within 24 months.",
      speakerNotes: "Keep this clean and bold. We are showing conservative but fast growth, matching the velocity of our developer adoption curve.",
      isGenerating: true // In generating state as shown in screenshot
    }
  ]);

  // Simulate AI generating Slide 4 over time
  useEffect(() => {
    const timer = setTimeout(() => {
      setSlides(prev => 
        prev.map(s => s.id === 4 ? { ...s, isGenerating: false } : s)
      );
    }, 8000);
    return () => clearTimeout(timer);
  }, []);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!copilotInput.trim()) return;

    const userMsg = { sender: "user", text: copilotInput };
    setChatMessages(prev => [...prev, userMsg]);
    setCopilotInput("");

    // Simulate AI response
    setTimeout(() => {
      setChatMessages(prev => [...prev, {
        sender: "copilot",
        text: `Applying real-time telemetry to Slide ${activeSlideId}... I've refined the slide typography and enhanced the micro-gradient contrast!`
      }]);
    }, 1500);
  };

  const activeSlide = slides.find(s => s.id === activeSlideId) || slides[0];

  return (
    <div className="min-h-screen bg-[#070a13] flex flex-col font-sans select-none text-slate-300 overflow-hidden">
      
      {/* ─── 1. TOP HEADER ─── */}
      <header className="h-14 w-full border-b border-white/5 bg-[#090f1d] flex items-center justify-between px-4 shrink-0 z-40">
        
        {/* Left: Logo & Back Link */}
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-1.5 p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors group">
            <ArrowLeft className="h-4 w-4" />
            <span className="text-[10px] font-bold uppercase tracking-wider hidden sm:inline">Back to OS</span>
          </Link>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-gradient-to-tr from-brand-indigo to-brand-blue flex items-center justify-center text-white">
              <Cpu className="h-3.5 w-3.5" />
            </div>
            <span className="font-extrabold text-white text-xs tracking-tight">IdeaGPT</span>
          </div>
        </div>

        {/* Center: Search Box */}
        <div className="relative w-full max-w-md mx-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search slides, assets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-[#04060c] border border-white/5 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/30 transition-all font-medium"
          />
        </div>

        {/* Right: Actions & User Avatar */}
        <div className="flex items-center gap-3.5">
          <button className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors relative">
            <Bell className="h-4 w-4" />
            <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-brand-pink shadow-[0_0_6px_rgba(236,72,153,0.8)]" />
          </button>
          
          <button className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors">
            <Bookmark className="h-4 w-4" />
          </button>

          <button className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold text-brand-blue bg-brand-blue/10 border border-brand-blue/20 px-3 py-1 rounded-lg uppercase tracking-wider hover:bg-brand-blue/20 transition-all">
            Upgrade
          </button>

          <div className="h-7 w-7 rounded-full border border-brand-blue/30 overflow-hidden shrink-0">
            <img
              src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80"
              alt="Alex Chen Profile"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

      </header>

      {/* ─── 2. MAIN LAYOUT GRID ─── */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* SIDEBAR: IdeaGPT Navigation */}
        <aside className="w-56 border-r border-white/5 bg-[#090f1d] p-4 flex flex-col justify-between shrink-0 overflow-y-auto">
          
          <div className="space-y-5">
            
            {/* Pro Plan Header Box */}
            <div className="p-3 bg-[#0c1328] border border-brand-blue/20 rounded-xl relative overflow-hidden">
              <span className="text-[7.5px] font-extrabold uppercase tracking-widest text-slate-500 block">
                Workspace Instance
              </span>
              <div className="flex items-center justify-between mt-1">
                <span className="text-[11px] font-bold text-white tracking-wide">IdeaGPT Pro</span>
                <span className="text-[8px] font-bold text-brand-blue bg-brand-blue/10 px-1.5 py-0.5 rounded border border-brand-blue/20 uppercase tracking-widest">
                  Active
                </span>
              </div>
            </div>

            {/* Action button */}
            <button className="w-full py-2.5 bg-gradient-to-r from-brand-indigo to-brand-blue text-white text-[10px] font-bold uppercase tracking-widest rounded-lg shadow-md shadow-brand-indigo/15 hover:opacity-90 flex items-center justify-center gap-1.5 transition-all">
              <Plus className="h-3.5 w-3.5 stroke-[3]" />
              New Analysis
            </button>

            {/* Nav Menu */}
            <nav className="space-y-1">
              {[
                { name: "Dashboard", icon: LayoutDashboard },
                { name: "Idea Analysis", icon: BarChart },
                { name: "Roadmaps", icon: Map },
                { name: "Tech Stacks", icon: Layers },
                { name: "Saved Reports", icon: FolderOpen },
                { name: "Settings", icon: Settings },
              ].map(item => {
                const Icon = item.icon;
                const isActive = activeSidebarItem === item.name;
                return (
                  <button
                    key={item.name}
                    onClick={() => setActiveSidebarItem(item.name)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                      isActive 
                        ? "bg-brand-indigo/15 text-brand-blue border-l-2 border-l-brand-purple border-y border-r border-brand-indigo/10 font-bold shadow-[0_0_12px_rgba(139,92,246,0.15)]" 
                        : "text-slate-400 hover:text-slate-200 hover:bg-white/5 border-l-2 border-l-transparent"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${isActive ? "text-brand-blue" : "text-slate-500"}`} />
                    {item.name}
                  </button>
                );
              })}
            </nav>

          </div>

          {/* Scrape Feed Status */}
          <div className="pt-4 border-t border-white/5 space-y-2">
            <span className="text-[8.5px] font-extrabold uppercase tracking-widest text-slate-500 block px-1">
              Core Engine
            </span>
            <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-400 bg-white/5 p-2 rounded-lg border border-white/5">
              <Radio className="h-3.5 w-3.5 text-brand-emerald animate-pulse" />
              <span>Matching Pipeline Online</span>
            </div>
          </div>

        </aside>

        {/* SLIDES NAVIGATOR PANEL */}
        <div className="w-52 border-r border-white/5 bg-[#080d1a] p-3 flex flex-col shrink-0 overflow-y-auto">
          <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block mb-3 px-1">
            Slides (12)
          </span>

          <div className="space-y-3 flex-1">
            {slides.map(slide => {
              const isActive = slide.id === activeSlideId;
              const isGenerating = slide.isGenerating;

              return (
                <button
                  key={slide.id}
                  onClick={() => !isGenerating && setActiveSlideId(slide.id)}
                  disabled={isGenerating}
                  className={`w-full text-left rounded-xl p-3 border transition-all flex flex-col justify-between ${
                    isActive 
                      ? "border-brand-purple border-2 bg-brand-purple/5 shadow-[0_0_12px_rgba(139,92,246,0.15)] scale-[1.01]" 
                      : isGenerating 
                        ? "border-dashed border-slate-700/50 bg-[#090f1d]/30 cursor-not-allowed opacity-75"
                        : "border-slate-800 bg-[#090f1d]/50 hover:border-slate-700 hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-bold text-white tracking-wide">
                      {slide.title}
                    </span>
                    {isGenerating && (
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-pink animate-ping" />
                    )}
                  </div>

                  <p className="text-[9px] text-slate-500 truncate mt-1.5 font-medium tracking-wide">
                    {isGenerating ? "Assembling canvas details..." : slide.subtitle}
                  </p>

                  {/* Thumbnail visualization shape */}
                  <div className="mt-3 h-10 w-full bg-[#090f1d] rounded-md border border-slate-700 p-1 flex flex-col justify-between shadow-sm">
                    <div className="h-1.5 w-1/2 bg-slate-600 rounded" />
                    {isGenerating ? (
                      <div className="flex items-center gap-1 text-[7px] font-bold text-brand-purple uppercase tracking-wider animate-pulse mt-1">
                        <Sparkles className="h-2 w-2" /> Generating...
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <div className="h-1 w-full bg-slate-700 rounded" />
                        <div className="h-1 w-3/4 bg-slate-700 rounded" />
                      </div>
                    )}
                  </div>

                </button>
              );
            })}
          </div>
        </div>

        {/* SLIDE EDITOR CANVAS (CENTER) */}
        <main className="flex-1 bg-[#04060c] p-6 overflow-y-auto flex flex-col gap-6 select-text">
          
          {/* Subheader Title & Action Tools */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-tight">
                  Series A - FinTech Disruptor
                </h2>
                <button className="p-1 rounded hover:bg-white/5 text-slate-500 hover:text-white transition-colors">
                  <PenTool className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-2 py-0.5 rounded uppercase tracking-wider">
                  Investor Ready
                </span>
                <span className="text-[9px] text-slate-500 font-semibold tracking-wide">
                  Last saved: 2 mins ago
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 select-none">
              <button className="px-3.5 py-1.5 bg-[#090f1d] border border-white/5 hover:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-300 rounded-lg flex items-center gap-1.5 transition-colors">
                <Share2 className="h-3.5 w-3.5" />
                Export
              </button>
              <button className="px-3.5 py-1.5 bg-[#090f1d] border border-white/5 hover:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-300 rounded-lg flex items-center gap-1.5 transition-colors">
                <Play className="h-3.5 w-3.5" />
                Present
              </button>
              <button className="px-3.5 py-1.5 bg-gradient-to-r from-brand-indigo to-brand-blue text-white text-[10px] font-bold uppercase tracking-wider rounded-lg flex items-center gap-1.5 shadow-lg shadow-brand-indigo/15 hover:opacity-90 transition-all">
                <Sparkles className="h-3.5 w-3.5 text-brand-pink fill-brand-pink/15" />
                AI Refine
              </button>
            </div>
          </div>

          {/* Main Slide Slide Container */}
          <div className="w-full aspect-[16/9] bg-[#090f1d] border border-white/5 rounded-2xl shadow-xl flex flex-col justify-between p-8 relative overflow-hidden select-none">
            
            {/* Top Toolbar overlay inside slide */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-slate-950/70 border border-white/5 px-3 py-1 rounded-full flex items-center gap-2.5 text-[10px] text-slate-500 font-bold tracking-widest uppercase">
              <span className="text-slate-300 hover:text-white cursor-pointer px-1">Tt</span>
              <span className="hover:text-white cursor-pointer px-1">Image</span>
              <span className="hover:text-white cursor-pointer px-1">Chart</span>
              <div className="h-3 w-px bg-white/10" />
              <span className="text-brand-purple hover:text-brand-blue cursor-pointer flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> AI Action
              </span>
            </div>

            {/* Decorative background grids */}
            <div className="absolute inset-0 cyber-grid opacity-[0.03] pointer-events-none" />

            {/* Bottom watermark inside slide */}
            <div className="flex items-center gap-1.5 opacity-40">
              <div className="h-4 w-4 rounded-md bg-white/5 flex items-center justify-center text-slate-400 text-[8px] font-extrabold">
                HT
              </div>
              <span className="text-[8px] uppercase tracking-widest font-extrabold">IdeaGPT // Slide {activeSlideId}</span>
            </div>

            {/* Center Slide Main Canvas Typography */}
            <div className="my-auto max-w-2xl mx-auto text-center space-y-4">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-brand-blue bg-brand-blue/10 border border-brand-blue/20 px-3 py-1 rounded-full inline-block shadow-[0_0_8px_rgba(59,130,246,0.1)]">
                {activeSlide.canvasTitle}
              </span>
              <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
                {activeSlide.canvasBold}{" "}
                <span className="bg-gradient-to-r from-brand-blue via-brand-indigo to-brand-purple bg-clip-text text-transparent">
                  {activeSlide.canvasHighlight}
                </span>{" "}
                {activeSlide.canvasEnd}
              </h1>
            </div>

            {/* Bottom slides count */}
            <div className="flex justify-between items-center text-[8.5px] uppercase font-extrabold text-slate-500 tracking-wider">
              <span>Confidential // Venture Deck</span>
              <span>Slide {activeSlideId} of 12</span>
            </div>

          </div>

          {/* AI Speaker Notes section */}
          <div className="bg-[#090f1d] border border-white/5 rounded-2xl p-5 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Bot className="h-4.5 w-4.5 text-brand-purple" />
              AI Generated Speaker Notes
            </h4>
            <p className="text-xs font-medium text-slate-400 leading-relaxed font-sans select-text">
              "{activeSlide.speakerNotes}"
            </p>
          </div>

        </main>

        {/* RIGHT SIDE PANEL: Copilot & Data Sources */}
        <aside className="w-80 border-l border-white/5 bg-[#090f1d] p-5 flex flex-col justify-between shrink-0 overflow-y-auto">
          
          <div className="space-y-6">
            
            {/* Box 1: Pitch Copilot Chat Drawer */}
            <div className="space-y-4">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 block flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-brand-purple" />
                Pitch Copilot
              </span>

              {/* Chat log wrapper */}
              <div className="space-y-3 max-h-[220px] overflow-y-auto">
                {chatMessages.map((msg, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-xl text-xs leading-relaxed space-y-1 ${
                      msg.sender === "copilot"
                        ? "bg-[#0c1328] border border-brand-indigo/10 text-slate-300"
                        : "bg-[#04060c] border border-white/5 text-brand-blue"
                    }`}
                  >
                    <div className="flex items-center justify-between select-none">
                      <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500">
                        {msg.sender === "copilot" ? "AI Copilot" : "Alex Chen"}
                      </span>
                    </div>
                    <p className="font-medium tracking-wide">{msg.text}</p>
                  </div>
                ))}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSendMessage} className="relative">
                <input
                  type="text"
                  placeholder="Ask AI to refine this slide..."
                  value={copilotInput}
                  onChange={(e) => setCopilotInput(e.target.value)}
                  className="w-full pl-3.5 pr-10 py-2.5 bg-[#04060c] border border-white/5 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/30 focus:ring-1 focus:ring-brand-blue/15 transition-all font-medium"
                />
                <button
                  type="submit"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 rounded-lg bg-white/5 hover:bg-brand-indigo/25 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

            </div>

            {/* Box 2: Linked Data Sources */}
            <div className="space-y-3.5">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 block">
                Linked Data Sources
              </span>

              <div className="space-y-2">
                
                {/* Source 1 */}
                <div className="p-3 bg-[#04060c] border border-white/5 rounded-xl flex items-center justify-between group hover:border-slate-800 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-brand-blue" />
                    <span className="text-xs font-semibold text-slate-300 truncate max-w-[140px] select-text">
                      Q3_Financials.csv
                    </span>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-600 group-hover:text-slate-400 transition-colors" />
                </div>

                {/* Source 2 */}
                <div className="p-3 bg-[#04060c] border border-white/5 rounded-xl flex items-center justify-between group hover:border-slate-800 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <FileCode className="h-4 w-4 text-brand-purple" />
                    <span className="text-xs font-semibold text-slate-300 truncate max-w-[140px] select-text">
                      Stripe API (Live)
                    </span>
                  </div>
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-emerald shadow-[0_0_6px_rgba(16,185,129,0.8)] animate-pulse shrink-0" />
                </div>

                {/* Source 3 */}
                <div className="p-3 bg-[#04060c] border border-white/5 rounded-xl flex items-center justify-between group hover:border-slate-800 transition-colors">
                  <div className="flex items-center gap-2.5 opacity-60">
                    <FileText className="h-4 w-4 text-slate-500 animate-pulse" />
                    <span className="text-xs font-semibold text-slate-400 truncate max-w-[140px] select-text">
                      Competitor_Data.pdf
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <RotateCw className="h-3 w-3 animate-spin" />
                    <span className="text-[8px] font-bold uppercase tracking-widest animate-pulse shrink-0 select-none">
                      Syncing
                    </span>
                  </div>
                </div>

              </div>

            </div>

          </div>

          {/* Sync Stats */}
          <div className="pt-4 border-t border-white/5 flex items-center justify-between text-[8px] text-slate-500 font-semibold tracking-wider uppercase">
            <span>Contextual Pipeline</span>
            <span className="text-brand-blue">Active</span>
          </div>

        </aside>

      </div>

    </div>
  );
}
