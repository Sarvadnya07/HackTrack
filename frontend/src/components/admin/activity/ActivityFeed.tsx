import { ActivityItem } from "@/types";
import { StatusBadge, StatusType } from "../status/StatusBadge";
import { Clock } from "lucide-react";

interface ActivityFeedProps {
  title?: string;
  activities: {
    id: string;
    action: string;
    target: string;
    timestamp: string;
    status: StatusType;
  }[];
}

export function ActivityFeed({ title = "Recent Activity", activities }: ActivityFeedProps) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#161F33] overflow-hidden">
      <div className="px-5 py-4 border-b border-white/10 bg-[#121826]">
        <h3 className="text-xs font-bold uppercase tracking-widest text-[#94A3B8]">{title}</h3>
      </div>
      <div className="divide-y divide-white/5">
        {activities.map((item) => (
          <div key={item.id} className="p-5 hover:bg-white/5 transition-colors flex items-start gap-4">
            <div className="mt-0.5">
              <StatusBadge status={item.status} />
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-sm text-[#F8FAFC]">
                <span className="font-semibold">{item.action}</span>{" "}
                <span className="text-[#94A3B8]">{item.target}</span>
              </p>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#94A3B8] uppercase tracking-wider">
                <Clock className="h-3 w-3" />
                {item.timestamp}
              </div>
            </div>
          </div>
        ))}
        {activities.length === 0 && (
          <div className="p-8 text-center text-sm text-[#94A3B8]">
            No recent activity.
          </div>
        )}
      </div>
    </div>
  );
}
