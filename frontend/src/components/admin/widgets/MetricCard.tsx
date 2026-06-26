import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface MetricCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  trend?: "up" | "down" | "neutral";
  className?: string;
}

export function MetricCard({ label, value, subValue, trend, className = "" }: MetricCardProps) {
  return (
    <div className={`rounded-xl border border-white/10 bg-[#161F33] p-5 flex flex-col justify-between ${className}`}>
      <div className="flex items-center justify-between pb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
          {label}
        </span>
        {trend === "up" && <TrendingUp className="h-4 w-4 text-emerald-500" />}
        {trend === "down" && <TrendingDown className="h-4 w-4 text-rose-500" />}
        {trend === "neutral" && <Minus className="h-4 w-4 text-slate-500" />}
      </div>
      <div>
        <div className="text-3xl font-bold tracking-tight text-[#F8FAFC]">
          {value}
        </div>
        {subValue && (
          <p className="text-[11px] font-medium text-[#94A3B8] mt-1.5">
            {subValue}
          </p>
        )}
      </div>
    </div>
  );
}
