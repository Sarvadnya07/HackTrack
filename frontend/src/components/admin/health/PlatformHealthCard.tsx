import { Activity, ServerCrash, CheckCircle2 } from "lucide-react";
import { StatusBadge } from "../status/StatusBadge";

export function PlatformHealthCard() {
  return (
    <div className="rounded-xl border border-white/10 bg-[#161F33] p-5 shadow-sm h-full flex flex-col justify-between">
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#4F8CFF]" />
          <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">Platform Health</h3>
        </div>
        <StatusBadge status="warning" label="Degraded" />
      </div>

      <div className="py-4 space-y-4">
        <div className="flex justify-between items-center text-sm">
          <span className="text-[#94A3B8] font-medium">Ingestion Queue</span>
          <span className="text-[#F8FAFC] font-mono font-bold text-[#4F8CFF]">4,120</span>
        </div>
        <div className="flex justify-between items-center text-sm">
          <span className="text-[#94A3B8] font-medium">API Latency</span>
          <span className="text-amber-500 font-mono font-bold">1,240ms</span>
        </div>
        <div className="flex justify-between items-center text-sm">
          <span className="text-[#94A3B8] font-medium">Database Load</span>
          <span className="text-emerald-500 font-mono font-bold">34%</span>
        </div>
      </div>

      <div className="pt-4 border-t border-white/5 flex items-start gap-3">
        <ServerCrash className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          High latency observed in external event ingestion pipelines. Moderation queues may experience a 5-minute delay.
        </p>
      </div>
    </div>
  );
}
