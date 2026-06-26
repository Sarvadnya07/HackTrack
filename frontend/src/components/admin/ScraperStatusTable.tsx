import { useScrapers } from "@/hooks/useAdmin";
import { Power, Play } from "lucide-react";

export function ScraperStatusTable() {
  const { data: scrapers = [], isLoading } = useScrapers();

  if (isLoading) {
    return <div className="text-white">Loading scrapers...</div>;
  }

  return (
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
              
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                isActive ? "bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald"
                : isFailed ? "bg-red-950/40 border border-red-500/20 text-red-400"
                : "bg-slate-900 border-white/5 text-[#94A3B8]"
              }`}>
                <span className={`h-1.5 w-1.5 rounded-full ${
                  isActive ? "bg-brand-emerald animate-pulse"
                  : isFailed ? "bg-red animate-ping"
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

            <div className="pt-2 border-t border-white/5 flex items-center justify-end gap-3">
              {isActive ? (
                <button className="px-3.5 py-2 bg-slate-900 border border-white/5 text-slate-400 hover:text-white text-[9px] font-bold uppercase tracking-wider rounded-lg flex items-center gap-1.5">
                  <Power className="h-3.5 w-3.5" /> Halt Scraper
                </button>
              ) : (
                <button className="px-3.5 py-2 bg-gradient-to-r from-brand-indigo to-brand-blue text-white text-[9px] font-bold uppercase tracking-wider rounded-lg flex items-center gap-1.5 shadow-md shadow-brand-indigo/15">
                  <Play className="h-3.5 w-3.5 fill-white" /> Run Now
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
