import { cn } from "@/lib/utils";

export type StatusType = "healthy" | "warning" | "critical" | "paused" | "processing";

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const styles = {
    healthy: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    warning: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    critical: "bg-rose-500/10 text-rose-500 border-rose-500/20 animate-pulse",
    paused: "bg-slate-500/10 text-slate-400 border-slate-500/20",
    processing: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  };

  const dotStyles = {
    healthy: "bg-emerald-500",
    warning: "bg-amber-500",
    critical: "bg-rose-500",
    paused: "bg-slate-400",
    processing: "bg-blue-500",
  };

  return (
    <div className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border", styles[status], className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", dotStyles[status])} />
      {label || status}
    </div>
  );
}
