"use client";

import PortalLayout from "@/components/PortalLayout";
import BrowserExtensionPopup from "@/components/shared/BrowserExtensionPopup";
import { Laptop, Chrome, Sparkles, Award, ShieldAlert, Cpu } from "lucide-react";

export default function BrowserExtensionExperience() {
  return (
    <PortalLayout>
      <div className="space-y-8 max-w-6xl">
        
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Chrome className="h-6 w-6 text-brand-blue" />
              Browser Extension Experience
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Automatic opportunity detection, scrapers integration, and smart event parsing on active tabs.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[9px] font-bold text-brand-blue bg-brand-blue/10 border border-brand-blue/20 px-2.5 py-1 rounded-full uppercase tracking-wider animate-pulse-slow">
            <Cpu className="h-4 w-4" /> Chrome Utility Active
          </div>
        </section>

        {/* Extension Splits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: Browser emulator popup */}
          <div className="lg:col-span-5 flex justify-center py-4">
            <div className="space-y-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block text-center">Extension Popup Preview</span>
              <BrowserExtensionPopup />
            </div>
          </div>

          {/* RIGHT: System documentation and scraper stats */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Value Proposition */}
            <div className="glass-panel p-6 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">AI Scraper Core</span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Tab Scraper Autopilot</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Install our official Chrome or Firefox extension to scrape developer events on the fly. When visiting websites like Devpost, HackerEarth, Meetup, or local SPPU college boards, the AI detects relevant opportunity pages, parses prize pools, scores compatibility ratios, and saves them directly with 1 click.
              </p>

              <div className="p-3 bg-[#090f1d] border border-white/5 rounded-xl flex items-start gap-2.5 text-[10px] leading-relaxed text-slate-400 font-semibold">
                <Sparkles className="h-4 w-4 text-brand-purple shrink-0 animate-pulse" />
                <span>
                  <strong>Privacy First:</strong> No personal browsing data is transferred. Our parsing scripts run locally in the client context before submitting clean JSONs.
                </span>
              </div>
            </div>

            {/* Scraper activity logs */}
            <div className="glass-panel p-6 bg-[#121826] border border-white/5 rounded-2xl space-y-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Tab Scraper Active Metrics</h4>
              
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3.5 bg-[#090f1d] border border-white/5 rounded-xl">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase block tracking-wider">Total Scraped</span>
                  <div className="text-sm font-mono font-extrabold text-brand-blue mt-1">402 Targets</div>
                </div>

                <div className="p-3.5 bg-[#090f1d] border border-white/5 rounded-xl">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase block tracking-wider">Auto Saved</span>
                  <div className="text-sm font-mono font-extrabold text-brand-purple mt-1">84 Events</div>
                </div>

                <div className="p-3.5 bg-[#090f1d] border border-white/5 rounded-xl">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase block tracking-wider">Latency</span>
                  <div className="text-sm font-mono font-extrabold text-brand-emerald mt-1">&lt; 12ms</div>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </PortalLayout>
  );
}
