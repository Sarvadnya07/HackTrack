"use client";

import { Award, Briefcase, Sparkles, TrendingUp, Users, ArrowRight } from "lucide-react";

interface Company {
  name: string;
  industry: string;
  employees: string;
  culture: string[];
  activeOpenings: number;
  demandTrend: { skill: string; value: number }[];
  hiringRating: number;
}

interface CompanyProfileCardProps {
  company: Company;
}

export default function CompanyProfileCard({ company }: CompanyProfileCardProps) {
  return (
    <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4 hover:border-brand-purple/20 transition-all duration-300 relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-24 h-24 bg-brand-purple/5 blur-xl pointer-events-none rounded-full" />
      
      {/* Header Info */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500">Premium Partner</span>
            <span className="h-1.5 w-1.5 rounded-full bg-brand-purple shadow-[0_0_8px_rgba(139,92,246,0.8)]" />
          </div>
          <h4 className="text-sm font-bold text-white tracking-tight leading-tight">{company.name}</h4>
          <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">{company.industry} • {company.employees}</p>
        </div>

        {/* Total Openings Badge */}
        <div className="bg-[#090f1d] border border-white/5 px-2.5 py-1.5 rounded-xl text-center">
          <div className="text-xs font-mono font-extrabold text-brand-purple">{company.activeOpenings}</div>
          <span className="text-[7px] font-extrabold text-slate-500 uppercase tracking-widest block">Jobs</span>
        </div>
      </div>

      {/* Culture Tags */}
      <div className="flex flex-wrap gap-1.5">
        {company.culture.map((tag, idx) => (
          <span key={idx} className="px-2 py-0.5 bg-slate-900/60 border border-white/5 text-[9px] font-semibold text-slate-400 rounded">
            {tag}
          </span>
        ))}
      </div>

      {/* Skill Demand Trends Visualizer */}
      <div className="space-y-2.5 pt-3 border-t border-white/5">
        <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500 block flex items-center gap-1">
          <TrendingUp className="h-3.5 w-3.5 text-brand-purple" /> Dynamic Skill Demand Rating
        </span>
        <div className="space-y-2">
          {company.demandTrend.map((t, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex justify-between text-[9px] font-bold text-slate-400">
                <span>{t.skill}</span>
                <span className="text-brand-purple">{t.value}%</span>
              </div>
              <div className="h-1 w-full bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand-indigo to-brand-purple rounded-full"
                  style={{ width: `${t.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action CTA link */}
      <button className="w-full py-2 bg-slate-900 hover:bg-[#131b34] text-[9px] font-extrabold uppercase tracking-wider text-slate-300 hover:text-white rounded-lg border border-white/10 transition-colors flex items-center justify-center gap-1 group/btn">
        View Company Careers
        <ArrowRight className="h-3 w-3 group-hover/btn:translate-x-1 transition-transform" />
      </button>
    </div>
  );
}
