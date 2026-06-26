import { usePendingEvents, useApproveEvent, useRejectEvent } from "@/hooks/useAdmin";
import { Check } from "lucide-react";

export function ModerationPanel() {
  const { data: pendingEvents = [], isLoading } = usePendingEvents();
  const approveMutation = useApproveEvent();
  const rejectMutation = useRejectEvent();

  if (isLoading) {
    return <div className="text-white">Loading moderation queue...</div>;
  }

  return (
    <div className="space-y-4">
      {pendingEvents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 border border-dashed border-white/5 rounded-2xl bg-[#161F33]/20">
          <Check className="h-8 w-8 text-brand-emerald mb-3" />
          <p className="text-slate-400 text-sm font-semibold tracking-wide">Moderation queue cleared</p>
        </div>
      ) : (
        pendingEvents.map((event) => (
          <div
            key={event.id}
            className={`glass-panel rounded-2xl p-6 border transition-all duration-300 relative flex flex-col md:flex-row justify-between gap-6 ${
              event.isSpam ? "border-red-500/20 bg-red-950/5" : "border-white/5"
            }`}
          >
            <div className="flex-1 space-y-4">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                  Pending Approval
                </span>
                <span className="text-[9px] text-[#94A3B8] font-semibold">Source: {event.source}</span>
                {event.isDuplicate && (
                  <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-yellow-950/40 border border-yellow-500/20 text-yellow-400 animate-pulse">
                    Duplicate Detected
                  </span>
                )}
                {event.isSpam && (
                  <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-red-950/40 border border-red-500/20 text-red-400 animate-pulse">
                    Toxicity Risk
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <h4 className="text-base font-bold text-slate-100">{event.title}</h4>
                <p className="text-xs text-[#94A3B8] font-semibold">Hosted by {event.organizer}</p>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {event.tags.map((tag: string) => (
                  <span key={tag} className="text-[9px] bg-slate-900 border border-white/5 text-slate-300 font-mono px-2 py-0.5 rounded">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex md:flex-col justify-end gap-3 flex-shrink-0 pt-4 md:pt-0 border-t md:border-t-0 border-white/5">
              <button
                disabled={approveMutation.isPending}
                onClick={() => approveMutation.mutate(event.id)}
                className="px-4 py-2.5 bg-brand-emerald/10 border border-brand-emerald/20 hover:bg-brand-emerald/20 text-brand-emerald text-xs font-bold uppercase tracking-wider rounded-lg transition-all disabled:opacity-50"
              >
                Approve
              </button>
              <button
                disabled={rejectMutation.isPending}
                onClick={() => rejectMutation.mutate(event.id)}
                className="px-4 py-2.5 bg-red-950 border border-red-500/20 text-red-400 hover:text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-all disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
