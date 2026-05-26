"use client";

import { Brain, Cpu, Compass, Sparkles, TrendingUp, ArrowRight, Zap } from "lucide-react";

export default function AICommandWidget() {
  const recommendations = [
    { title: "Pune AI Buildathon", reason: "Leverage Gemini APIs to build enterprise AI solutions.", score: 98, link: "/discover" },
    { title: "Rust Contract Refactoring Prep", reason: "Addresses 15% skill gap detected in career audit.", score: 85, link: "/career" },
  ];

  return (
    <div className="glass-panel p-6 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-6">
      
      {/* Title */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-brand-purple fill-brand-purple/20 animate-pulse" />
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">AI Command Core</h4>
            <p className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider">Autonomous Growth Optimization</p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[9px] font-bold text-brand-blue bg-brand-blue/10 border border-brand-blue/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
          <Brain className="h-3.5 w-3.5" /> Core Active
        </div>
      </div>

      {/* Primary recommendation alert card */}
      <div className="p-4 bg-gradient-to-br from-[#0c1328] to-[#121826] border border-white/10 rounded-2xl relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-24 h-24 bg-brand-blue/10 blur-xl pointer-events-none rounded-full" />
        
        <div className="flex items-center justify-between gap-4">
          <span className="text-[9px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
            Next Best Opportunity
          </span>
          <span className="text-[10px] font-mono font-bold text-brand-purple">98% match</span>
        </div>

        <h5 className="text-xs font-bold text-slate-200 mt-2.5 leading-tight group-hover:text-brand-blue transition-colors">
          Optimize Rust WASM smart contracts
        </h5>
        <p className="text-[10px] text-slate-400 mt-1 font-medium leading-relaxed">
          Closing this skill gap now will unlock 3 high-paying Solidity/Rust developer internships listed in Pune.
        </p>

        <a
          href="/career"
          className="mt-3.5 w-full py-1.5 bg-[#090f1d] hover:bg-[#131b34] text-[9px] font-extrabold uppercase tracking-wider text-slate-300 rounded-lg border border-white/10 transition-colors flex items-center justify-center gap-1 group/btn"
        >
          Execute Prep Guide
          <ArrowRight className="h-3 w-3 group-hover/btn:translate-x-1 transition-transform" />
        </a>
      </div>

      {/* Secondary items list */}
      <div className="space-y-3">
        <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Recommended Tasks</span>

        {recommendations.map((item, idx) => (
          <div key={idx} className="flex gap-4 p-3 bg-slate-900/60 border border-white/5 rounded-xl items-center hover:border-white/10 transition-all">
            <div className="flex-1 space-y-0.5">
              <h5 className="text-xs font-bold text-slate-200">{item.title}</h5>
              <p className="text-[10px] text-slate-400 font-medium leading-relaxed">{item.reason}</p>
            </div>
            
            <a
              href={item.link}
              className="px-3.5 py-2 bg-slate-900 border border-white/5 hover:border-brand-blue/30 text-[9px] font-extrabold uppercase tracking-wider text-brand-blue rounded-lg transition-all"
            >
              Analyze
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
