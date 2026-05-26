"use client";

import { TrendingUp, Sparkles, HelpCircle, Layers } from "lucide-react";

interface ForecastData {
  label: string;
  current: number;
  projected: number;
}

export default function ForecastAnalyticsCard() {
  const forecasts: ForecastData[] = [
    { label: "AI & Neural Networks", current: 40, projected: 85 },
    { label: "Systems Architecture", current: 65, projected: 90 },
    { label: "Vector Search Databases", current: 20, projected: 75 },
    { label: "Smart Contracts", current: 50, projected: 80 },
  ];

  return (
    <div className="glass-panel p-6 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-6">
      
      {/* Title */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="space-y-1">
          <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500">Predictive Modeling</span>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">Skill Growth Forecast</h4>
        </div>

        <div className="flex items-center gap-1.5 text-[9px] font-bold text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
          <TrendingUp className="h-3.5 w-3.5" /> Q4 Projections
        </div>
      </div>

      {/* Grid Forecasts */}
      <div className="space-y-4">
        {forecasts.map((f, idx) => (
          <div key={idx} className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>{f.label}</span>
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="text-slate-500">Current: {f.current}%</span>
                <span className="text-brand-purple">→ Forecasted: {f.projected}%</span>
              </div>
            </div>

            {/* Dual Bar System */}
            <div className="relative h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-white/5">
              {/* Projected Bar (background blur glow) */}
              <div
                className="absolute h-full bg-brand-purple/20 rounded-full"
                style={{ width: `${f.projected}%` }}
              />
              {/* Animated Current Bar */}
              <div
                className="absolute h-full bg-gradient-to-r from-brand-blue to-brand-purple rounded-full shadow-[0_0_8px_rgba(79,140,255,0.4)]"
                style={{ width: `${f.current}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Footer Insight Alert */}
      <div className="p-3.5 bg-brand-blue/10 border border-brand-blue/20 text-brand-blue rounded-xl flex items-start gap-2.5 text-[9px] leading-relaxed font-semibold">
        <Sparkles className="h-4 w-4 text-brand-purple flex-shrink-0 mt-0.5 animate-pulse" />
        <span>
          <strong>Forecast Engine Insight:</strong> Completing one virtual AI hackathon in the next 14 days will accelerate your RAG pipeline knowledge scores to the projected target 3 weeks ahead of schedule.
        </span>
      </div>
    </div>
  );
}
