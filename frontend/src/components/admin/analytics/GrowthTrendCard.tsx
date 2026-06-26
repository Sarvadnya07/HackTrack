import { TrendingUp, Users } from "lucide-react";

export function GrowthTrendCard() {
  // Mock data for the sparkline (height percentages)
  const sparklineData = [20, 35, 25, 45, 60, 50, 80, 75, 90, 100, 85, 95];

  return (
    <div className="rounded-xl border border-white/10 bg-[#161F33] p-5 flex flex-col justify-between h-full">
      <div className="flex justify-between items-start mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-[#8B5CF6]" />
            <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">User Growth</h3>
          </div>
          <p className="text-xs text-[#94A3B8]">Registrations (30d)</p>
        </div>
        <div className="flex items-center gap-1 bg-emerald-500/10 text-emerald-500 px-2 py-1 rounded text-[10px] font-bold">
          <TrendingUp className="h-3 w-3" />
          +14.2%
        </div>
      </div>

      <div className="space-y-4">
        <div className="text-3xl font-bold tracking-tight text-[#F8FAFC]">
          1,482
        </div>
        
        {/* CSS-based Sparkline Bar Chart */}
        <div className="h-12 flex items-end justify-between gap-1 mt-auto">
          {sparklineData.map((val, idx) => (
            <div 
              key={idx} 
              className="w-full bg-[#8B5CF6] hover:bg-[#A78BFA] transition-colors rounded-t-sm"
              style={{ height: `${val}%` }}
              title={`Day ${idx + 1}: ${val * 10} users`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
