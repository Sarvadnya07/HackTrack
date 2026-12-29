"use client";

import AICommandWidget from "@/components/shared/AICommandWidget";
import ForecastAnalyticsCard from "@/components/shared/ForecastAnalyticsCard";
import { Laptop, Sparkles, Brain, Cpu, Compass, TrendingUp, AlertCircle, RefreshCw } from "lucide-react";
import { useState } from "react";

export default function FutureAICommandCenter() {
  const [activeTab, setActiveTab] = useState<"forecast" | "synergy" | "trends">("forecast");

  return (
    <>
      <div className="space-y-8 max-w-6xl">
        <div role="note" className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <strong>Preview — Static Demo UI:</strong> Forecasting and command widgets are illustrative previews and are not backed by autonomous ML pipelines.
        </div>
        
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Cpu className="h-6 w-6 text-brand-purple" />
              Future AI Command Center
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              The ultimate central control panel. Predictive models, synergy forecasts, and autonomous growth recommendation engines.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[9px] font-bold text-amber-300 bg-amber-500/10 border border-amber-400/20 px-2.5 py-1.5 rounded-full uppercase tracking-wider">
            <Brain className="h-4 w-4" /> Preview Demo Mode
          </div>
        </section>

        {/* Command Center layout splits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: central command console widgets */}
          <div className="lg:col-span-6 space-y-6">
            <AICommandWidget />
          </div>

          {/* RIGHT: Predictive modeling forecasts */}
          <div className="lg:col-span-6 space-y-6">
            <ForecastAnalyticsCard />
          </div>

        </div>

      </div>
    </>
  );
}
