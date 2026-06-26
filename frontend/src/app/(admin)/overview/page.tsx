"use client";

import { useAdminStore } from "@/store/admin/useAdminStore";
import { PlatformHealthCard } from "@/components/admin/health/PlatformHealthCard";
import { IncidentCard } from "@/components/admin/health/IncidentCard";
import { ModerationPreviewCard } from "@/components/admin/moderation/ModerationPreviewCard";
import { ActivityFeed } from "@/components/admin/activity/ActivityFeed";
import { GrowthTrendCard } from "@/components/admin/analytics/GrowthTrendCard";

const MOCK_ACTIVITIES = [
  { id: "a-1", action: "Approved Hackathon", target: "Solana Hyperdrive", timestamp: "2 mins ago", status: "healthy" as const },
  { id: "a-2", action: "System Alert", target: "API Rate Limit Near", timestamp: "15 mins ago", status: "warning" as const },
  { id: "a-3", action: "Scraper Failed", target: "Legacy Meetup Source", timestamp: "1 hour ago", status: "critical" as const },
  { id: "a-4", action: "Organizer Verified", target: "TechHub Pune", timestamp: "2 hours ago", status: "healthy" as const },
];

export default function OverviewPage() {
  const { viewMode } = useAdminStore();
  const isCompact = viewMode === "compact";

  return (
    <div className={`space-y-${isCompact ? '4' : '8'}`}>
      
      {/* HEADER */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight text-white">Command Center</h2>
          <p className="text-xs font-medium text-[#94A3B8]">
            Real-time platform health and operational workflows.
          </p>
        </div>
      </div>

      {/* PRIORITY 1: PLATFORM HEALTH */}
      <section>
        <h3 className="text-xs font-bold uppercase tracking-widest text-[#94A3B8] mb-3 ml-1">Platform Health</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1">
            <PlatformHealthCard />
          </div>
          <div className="lg:col-span-2">
            <IncidentCard />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* PRIORITY 2: MODERATION WORKFLOWS */}
        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#94A3B8] ml-1">Moderation Queue</h3>
          <ModerationPreviewCard />
        </div>

        {/* PRIORITY 3 & 4: ACTIVITY & ANALYTICS */}
        <div className="lg:col-span-1 space-y-6">
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#94A3B8] ml-1">Activity Feed</h3>
            <ActivityFeed activities={MOCK_ACTIVITIES} />
          </div>
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#94A3B8] ml-1">Analytics</h3>
            <GrowthTrendCard />
          </div>
        </div>

      </div>

    </div>
  );
}
