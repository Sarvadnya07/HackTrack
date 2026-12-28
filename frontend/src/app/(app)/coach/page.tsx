"use client";

import AIChatPanel from "@/components/shared/AIChatPanel";
import CareerRoadmapWidget from "@/components/shared/CareerRoadmapWidget";
import { useAppStore } from "@/store/useAppStore";
import { Bot, Compass, Sparkles } from "lucide-react";

export default function AICareerCoach() {
  const user = useAppStore((state) => state.user);

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Bot className="h-6 w-6 text-brand-purple" aria-hidden="true" />
            AI Career Coach
          </h1>
          <p className="text-xs font-semibold text-slate-400 tracking-wide">
            Event-grounded guidance backed by real published HackTrack records.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-brand-blue bg-brand-blue/10 border border-brand-blue/20 px-2.5 py-1 rounded-full uppercase tracking-wider">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> PostgreSQL Grounded
        </div>
      </section>

      {/* Coach interface splits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT: Interactive Assistant Chat */}
        <div className="lg:col-span-7">
          <AIChatPanel />
        </div>

        {/* RIGHT: Roadmaps & Verified Profile Metrics */}
        <div className="lg:col-span-5 space-y-6">
          <CareerRoadmapWidget />

          <div className="glass-panel p-5 bg-[#121826] border border-white/5 rounded-2xl space-y-4">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 block">
              Profile Metrics
            </span>
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Compass className="h-4 w-4 text-brand-blue" aria-hidden="true" /> Account Snapshot
            </h2>

            <div className="space-y-3">
              <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-xs font-semibold text-slate-400">
                <span>Talent Percentile</span>
                <span className="text-slate-200">
                  {user?.talentPercentile !== undefined && user?.talentPercentile !== null
                    ? `Top ${user.talentPercentile}%`
                    : "Not computed"}
                </span>
              </div>

              <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-xs font-semibold text-slate-400">
                <span>Resume Score</span>
                <span className="text-slate-200">
                  {user?.resumeScore !== undefined && user?.resumeScore !== null
                    ? `${user.resumeScore} / 100`
                    : "Not computed"}
                </span>
              </div>

              <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-xs font-semibold text-slate-400">
                <span>Declared Skills</span>
                <span className="text-slate-200">{user?.skills?.length ?? 0}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
