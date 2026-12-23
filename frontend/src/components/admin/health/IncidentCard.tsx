import { AlertTriangle, Clock } from "lucide-react";

export function IncidentCard() {
  return (
    <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-5 relative overflow-hidden group h-full">
      <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/10 blur-3xl pointer-events-none rounded-full" />
      
      <div className="flex items-center gap-2 mb-3">
        <div className="p-1.5 bg-rose-500/20 rounded-md">
          <AlertTriangle className="h-4 w-4 text-rose-500" />
        </div>
        <h3 className="text-sm font-bold tracking-tight text-rose-100">Active Incident</h3>
        <span className="ml-auto flex items-center gap-1 text-[10px] font-bold text-rose-500/70 uppercase tracking-wider">
          <Clock className="h-3 w-3" /> 23m elapsed
        </span>
      </div>

      <p className="text-xs text-rose-200/80 leading-relaxed font-medium mb-4">
        Scraper source &quot;Legacy Meetup Integration&quot; has been rate limited. Automatic fallback is engaging. Expect duplicate event anomalies in the moderation queue.
      </p>

      <div className="flex items-center gap-3">
        <button className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold uppercase tracking-wider rounded-lg transition-colors">
          Acknowledge
        </button>
        <button className="px-4 py-2 bg-transparent hover:bg-white/5 border border-transparent text-[#94A3B8] hover:text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors">
          View Logs
        </button>
      </div>
    </div>
  );
}
