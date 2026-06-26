import { AlertTriangle, Info, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertSeverity = "info" | "warning" | "error" | "success";

interface AlertBannerProps {
  title: string;
  message?: string;
  severity: AlertSeverity;
  className?: string;
  action?: React.ReactNode;
}

export function AlertBanner({ title, message, severity, className, action }: AlertBannerProps) {
  const styles = {
    info: "bg-blue-500/10 border-blue-500/20 text-blue-400",
    warning: "bg-amber-500/10 border-amber-500/20 text-amber-400",
    error: "bg-rose-500/10 border-rose-500/20 text-rose-400",
    success: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400",
  };

  const icons = {
    info: <Info className="h-5 w-5" />,
    warning: <AlertTriangle className="h-5 w-5" />,
    error: <XCircle className="h-5 w-5" />,
    success: <CheckCircle2 className="h-5 w-5" />,
  };

  return (
    <div className={cn("p-4 rounded-xl border flex gap-4 items-start", styles[severity], className)}>
      <div className="shrink-0 mt-0.5">
        {icons[severity]}
      </div>
      <div className="flex-1 space-y-1">
        <h4 className="text-sm font-semibold tracking-wide">{title}</h4>
        {message && <p className="text-xs opacity-80 leading-relaxed">{message}</p>}
      </div>
      {action && (
        <div className="shrink-0 ml-4">
          {action}
        </div>
      )}
    </div>
  );
}
