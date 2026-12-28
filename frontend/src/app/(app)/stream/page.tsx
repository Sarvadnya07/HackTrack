"use client";

import LiveActivityCard from "@/components/shared/LiveActivityCard";
import Link from "next/link";
import { useState, useEffect } from "react";
import { TrendingUp, Radio, Info } from "lucide-react";
import { useWebSocket } from "@/hooks/useWebSocket";
import type { ActivityItem } from "@/types";

// ─── Static sample entries shown until live WebSocket backend is connected ───

const INITIAL_ACTIVITIES: ActivityItem[] = [
  {
    id: "1",
    user: "Pratik Patwardhan",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80",
    action: "registered for",
    target: "Pune AI Buildathon 2026",
    time: "Just now",
    category: "AI / ML",
    participantsCount: 384,
    reactions: 12,
  },
  {
    id: "2",
    user: "Samiksha Deshmukh",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80",
    action: "submitted milestone on",
    target: "Solana Hyperdrive",
    time: "2 mins ago",
    category: "Web3",
    participantsCount: 1102,
    reactions: 45,
  },
  {
    id: "3",
    user: "Amit Ranade",
    avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=100&q=80",
    action: "joined the interest guild",
    target: "Pune Systems & Rust",
    time: "15 mins ago",
    category: "Systems",
    participantsCount: 204,
    reactions: 8,
  },
];

export default function RealTimeEventStream() {
  const [streamActive, setStreamActive] = useState(true);
  const [activities, setActivities] = useState<ActivityItem[]>(INITIAL_ACTIVITIES);

  // Try real WebSocket first
  const { data: wsData, status: wsStatus } = useWebSocket<ActivityItem>("/ws/stream");

  // When a real WebSocket message arrives, prepend it
  useEffect(() => {
    if (wsData && streamActive) {
      setActivities((prev) => [wsData, ...prev.slice(0, 4)]);
    }
  }, [wsData, streamActive]);

  const isLiveConnected = wsStatus === "connected";

  return (
    <>
      <div className="space-y-8 max-w-6xl">
        {/* Preview / Sample Data Notice */}
        {!isLiveConnected && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
          >
            <div className="flex items-start sm:items-center gap-2.5">
              <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              <p>
                <span className="font-bold uppercase tracking-wider text-amber-300 mr-1.5">
                  Preview / Sample Data
                </span>
                Live backend stream data for this module is not yet connected. Showing static sample entries with no simulated activity.
              </p>
            </div>
            <Link
              href="/discover"
              className="shrink-0 self-start sm:self-center text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 transition-colors"
            >
              Browse live events
            </Link>
          </div>
        )}
        
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded border ${
                  isLiveConnected
                    ? "bg-red-950/40 border-red-500/20 text-red-400 animate-pulse"
                    : "bg-amber-500/10 border-amber-500/20 text-amber-300"
                }`}
              >
                {isLiveConnected ? "Live Broadcast" : "Sample Preview"}
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                <Radio className="h-6 w-6 text-brand-purple" />
                Real-Time Event Stream
              </h2>
            </div>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Activity feed layout for dev registrations, submissions, and regional tech activity.
            </p>
          </div>

          <button
            onClick={() => setStreamActive(!streamActive)}
            className={`px-4 py-2 text-[10px] font-extrabold uppercase tracking-wider transition-all rounded-lg flex items-center gap-1.5 ${
              streamActive && isLiveConnected
                ? "bg-brand-purple/10 border border-brand-purple/30 text-brand-purple"
                : "bg-slate-900 border border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                streamActive && isLiveConnected ? "bg-brand-purple animate-ping" : "bg-slate-600"
              }`}
            />
            {isLiveConnected
              ? streamActive
                ? "Stream Connected"
                : "Stream Paused"
              : "Awaiting Live Feed"}
          </button>
        </section>

        {/* Dynamic Activity Feeds */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Live stream card list */}
          <div className="lg:col-span-8 space-y-4">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Activity Broadcast Feed</span>
            
            <div className="space-y-4">
              {activities.map((activity) => (
                <LiveActivityCard key={activity.id} activity={activity} />
              ))}
            </div>
          </div>

          {/* Right Column: Trending Metrics & Live heat stats */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Live trend stats */}
            <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Ecosystem Vitality</span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Live Metrics & Heat</h4>

              <div className="space-y-3 pt-2">
                <div className="p-3 bg-[#090f1d] border border-white/5 rounded-xl">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase block tracking-wider">Active Registrations / Hr</span>
                  <div className="text-lg font-mono font-extrabold text-brand-blue mt-1">142 Competitors</div>
                </div>

                <div className="p-3 bg-[#090f1d] border border-white/5 rounded-xl">
                  <span className="text-[8px] font-extrabold text-slate-500 uppercase block tracking-wider">Hot Technology Cluster</span>
                  <div className="text-lg font-mono font-extrabold text-brand-purple mt-1">Rust / WASM Web3</div>
                </div>
              </div>
            </div>

            {/* Trending Event Radar */}
            <div className="glass-panel p-5 bg-[#121826] border border-white/5 rounded-2xl space-y-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-brand-blue" /> Trending Opportunities
              </h4>

              <div className="space-y-3">
                {[
                  { title: "Pune AI Buildathon", count: "384 entries", inc: "+12% this hour" },
                  { title: "PICT Tech Nexus", count: "210 entries", inc: "+8% this hour" },
                ].map((item, idx) => (
                  <div key={idx} className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center">
                    <div className="space-y-0.5">
                      <h5 className="text-xs font-bold text-slate-200">{item.title}</h5>
                      <span className="text-[9px] text-slate-500">{item.count}</span>
                    </div>
                    <span className="text-[8px] font-bold text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-2 py-0.5 rounded uppercase">
                      {item.inc}
                    </span>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>

      </div>
    </>
  );
}
