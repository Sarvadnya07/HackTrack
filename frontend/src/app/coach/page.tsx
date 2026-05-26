"use client";

import PortalLayout from "@/components/PortalLayout";
import AIChatPanel from "@/components/shared/AIChatPanel";
import CareerRoadmapWidget from "@/components/shared/CareerRoadmapWidget";
import { Bot, Sparkles, Brain, Compass, Users } from "lucide-react";

export default function AICareerCoach() {
  return (
    <PortalLayout>
      <div className="space-y-8 max-w-6xl">
        
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Bot className="h-6 w-6 text-brand-purple" />
              AI Career Coach
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              An autonomous conversational career assistant and growth roadmap modeling agent.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[9px] font-bold text-brand-blue bg-brand-blue/10 border border-brand-blue/20 px-2.5 py-1 rounded-full uppercase tracking-wider animate-pulse-slow">
            <Brain className="h-4 w-4" /> Orbit Core Active
          </div>
        </section>

        {/* Coach interface splits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: Live Interactive Assistant Chat */}
          <div className="lg:col-span-7">
            <AIChatPanel />
          </div>

          {/* RIGHT: Roadmaps & Talent Projections */}
          <div className="lg:col-span-5 space-y-6">
            <CareerRoadmapWidget />

            {/* Local talent rating metrics */}
            <div className="glass-panel p-5 bg-[#121826] border border-white/5 rounded-2xl space-y-4">
              <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500 block">Pune Local Benchmarking</span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-brand-blue" /> PICT & SPPU Talent Scores
              </h4>

              <div className="space-y-3">
                <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-[10px] font-bold text-slate-400">
                  <span>Your Talent Percentile</span>
                  <span className="text-brand-blue">Top 12%</span>
                </div>

                <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-[10px] font-bold text-slate-400">
                  <span>Active Resume Score</span>
                  <span className="text-brand-purple">88 / 100</span>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </PortalLayout>
  );
}
