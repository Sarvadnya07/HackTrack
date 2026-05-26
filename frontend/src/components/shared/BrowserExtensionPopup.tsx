"use client";

import { Award, CheckCircle2, RefreshCw, ShieldAlert, Sparkles, Plus, ExternalLink, Compass } from "lucide-react";
import { useState } from "react";

export default function BrowserExtensionPopup() {
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const mockScrapedEvent = {
    title: "Pune Web3 Summit 2026",
    host: "MIT-WPU Hackathon Division",
    domain: "mitwpu-summit.devpost.com",
    prize: "$10,000 USD Pool",
    location: "Kothrud, Pune (In-Person)",
    matchScore: 92,
    scrapedAt: "Just now",
  };

  const handleQuickAdd = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSaved(true);
    }, 1200);
  };

  return (
    <div className="w-[320px] bg-[#0c1020] border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)] relative overflow-hidden select-none font-sans">
      <div className="absolute top-0 right-0 w-24 h-24 bg-brand-blue/5 blur-xl pointer-events-none rounded-full" />

      {/* Extension Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
        <div className="flex items-center gap-1.5">
          <div className="h-5 w-5 bg-gradient-to-tr from-brand-indigo to-brand-blue flex items-center justify-center text-white rounded text-[10px] font-bold">
            HT
          </div>
          <span className="text-[10px] font-extrabold text-white tracking-widest uppercase">HackTrack Mini</span>
        </div>

        <div className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-emerald animate-pulse" />
          <span className="text-[8px] font-extrabold text-slate-500 uppercase tracking-widest">Extension Active</span>
        </div>
      </div>

      {/* Auto-Scrape Status Notification */}
      <div className="p-3 bg-brand-blue/10 border border-brand-blue/20 text-brand-blue rounded-xl flex items-start gap-2.5 text-[9px] leading-relaxed font-semibold">
        <Sparkles className="h-4 w-4 text-brand-purple flex-shrink-0 mt-0.5 animate-pulse" />
        <div>
          <span className="text-white block font-bold">Opportunity Scraped Automatically!</span>
          <span>We detected a hackathon posting on this browser tab.</span>
        </div>
      </div>

      {/* Scraped Info detail card */}
      <div className="bg-[#121826] border border-white/5 p-3.5 rounded-xl space-y-3">
        <div className="flex items-center justify-between gap-2 text-[9px] text-slate-500 font-bold font-mono">
          <span className="flex items-center gap-1 text-slate-400">
            <Compass className="h-3 w-3" /> {mockScrapedEvent.domain}
          </span>
          <span>{mockScrapedEvent.scrapedAt}</span>
        </div>

        <div className="space-y-1">
          <h5 className="text-xs font-extrabold text-slate-200 tracking-wide leading-tight group-hover:text-brand-blue transition-colors">
            {mockScrapedEvent.title}
          </h5>
          <p className="text-[9px] text-slate-500 font-bold uppercase">{mockScrapedEvent.host}</p>
        </div>

        {/* Compatibility and stipend */}
        <div className="flex items-center justify-between gap-4 text-[9px] font-bold pt-1.5 border-t border-white/5 text-slate-400">
          <div>
            <span className="text-slate-500 block text-[7px] uppercase tracking-widest">PRIZE POOL</span>
            <span className="text-brand-emerald">{mockScrapedEvent.prize}</span>
          </div>

          <div className="text-right">
            <span className="text-slate-500 block text-[7px] uppercase tracking-widest">COMPATIBILITY</span>
            <span className="text-brand-purple flex items-center gap-0.5 justify-end">
              <Sparkles className="h-3 w-3" /> {mockScrapedEvent.matchScore}%
            </span>
          </div>
        </div>
      </div>

      {/* Apply CTAs */}
      <div className="flex gap-2">
        <a
          href="https://devpost.com"
          target="_blank"
          rel="noreferrer"
          className="flex-1 py-2 bg-slate-900 border border-white/5 hover:border-white/10 text-slate-400 hover:text-white text-[9px] font-extrabold uppercase tracking-wider rounded-lg flex items-center justify-center gap-1 transition-all"
        >
          View Tab Link
          <ExternalLink className="h-3 w-3" />
        </a>

        <button
          onClick={handleQuickAdd}
          disabled={loading || saved}
          className={`flex-1 py-2 text-[9px] font-extrabold uppercase tracking-wider transition-all rounded-lg flex items-center justify-center gap-1 ${
            saved
              ? "bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald"
              : "bg-gradient-to-r from-brand-indigo to-brand-blue text-white shadow-md shadow-brand-indigo/15"
          }`}
        >
          {loading ? (
            <RefreshCw className="h-3 w-3 animate-spin" />
          ) : saved ? (
            <>
              <CheckCircle2 className="h-3 w-3" />
              Added to Radar
            </>
          ) : (
            <>
              <Plus className="h-3 w-3" />
              Add to Radar
            </>
          )}
        </button>
      </div>
    </div>
  );
}
