import { ShieldAlert, Check, X, ExternalLink } from "lucide-react";
import { StatusBadge } from "../status/StatusBadge";

const FLAG_DATA = [
  { id: "e-1", title: "Global Crypto Summit", reason: "Potential Spam / High Token Mentions", severity: "critical" as const, time: "10m ago" },
  { id: "e-2", title: "Pune AI Workshop", reason: "Missing Organizer Verification", severity: "warning" as const, time: "1h ago" },
  { id: "e-3", title: "Decentralized Futures", reason: "Duplicate Location Detected", severity: "warning" as const, time: "2h ago" },
];

export function ModerationPreviewCard() {
  return (
    <div className="rounded-xl border border-white/10 bg-[#161F33] overflow-hidden flex flex-col h-full">
      <div className="px-5 py-4 border-b border-white/10 bg-[#121826] flex justify-between items-center shrink-0">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#8B5CF6]" />
          <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">Priority Moderation Queue</h3>
        </div>
        <button className="text-[10px] font-bold uppercase tracking-wider text-[#4F8CFF] hover:text-white transition-colors">
          View All (124)
        </button>
      </div>

      <div className="divide-y divide-white/5 flex-1 overflow-y-auto">
        {FLAG_DATA.map((item) => (
          <div key={item.id} className="p-4 hover:bg-white/5 transition-colors group">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <StatusBadge status={item.severity} label={item.severity === "critical" ? "High Risk" : "Review"} />
                  <span className="text-[10px] text-[#94A3B8] font-medium">{item.time}</span>
                </div>
                <h4 className="text-sm font-bold text-[#F8FAFC]">{item.title}</h4>
                <p className="text-xs text-[#94A3B8]">{item.reason}</p>
              </div>

              <div className="flex flex-col gap-2 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <button className="flex items-center justify-center p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 rounded transition-colors" title="Approve">
                  <Check className="h-4 w-4" />
                </button>
                <button className="flex items-center justify-center p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded transition-colors" title="Reject">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
