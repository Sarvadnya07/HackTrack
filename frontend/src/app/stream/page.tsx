"use client";

import PortalLayout from "@/components/PortalLayout";
import LiveActivityCard from "@/components/shared/LiveActivityCard";
import { useState, useEffect, useCallback } from "react";
import { Activity, Flame, Users, TrendingUp, RefreshCw, Send, Radio } from "lucide-react";
import { useWebSocket } from "@/hooks/useWebSocket";
import { config } from "@/constants/config";
import type { ActivityItem } from "@/types";

// ─── Mock data generator for dev/offline fallback ─────────────

const MOCK_USERS = ["Rohan Joshi", "Snehal Patil", "Vikram Kulkarni", "Neha Shinde", "Pratik Patwardhan"];
const MOCK_ACTIONS = ["joined the team on", "bookmarked", "completed the checklist for", "started the roadmap for", "registered for"];
const MOCK_TARGETS = ["MIT-WPU Hack Summit", "PICT Web3 Odyssey", "Pune Rust/WASM Meetup", "SPPU Digital Hackathon", "Pune AI Buildathon 2026"];
const MOCK_CATEGORIES = ["Web3", "Systems", "AI", "Cloud", "FullStack"];
const MOCK_AVATARS = [
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80",
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80",
];

const createMockActivity = (): ActivityItem => ({
  id: Date.now().toString(),
  user: MOCK_USERS[Math.floor(Math.random() * MOCK_USERS.length)],
  avatar: MOCK_AVATARS[Math.floor(Math.random() * MOCK_AVATARS.length)],
  action: MOCK_ACTIONS[Math.floor(Math.random() * MOCK_ACTIONS.length)],
  target: MOCK_TARGETS[Math.floor(Math.random() * MOCK_TARGETS.length)],
  time: "Just now",
  category: MOCK_CATEGORIES[Math.floor(Math.random() * MOCK_CATEGORIES.length)],
  participantsCount: Math.floor(Math.random() * 500) + 100,
  reactions: Math.floor(Math.random() * 20),
});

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
    if (wsData) {
      setActivities((prev) => [wsData, ...prev.slice(0, 4)]);
    }
  }, [wsData]);

  // Fallback: mock simulation when real WS is disabled or unavailable
  const addMockActivity = useCallback(() => {
    setActivities((prev) => [createMockActivity(), ...prev.slice(0, 4)]);
  }, []);

  useEffect(() => {
    // Use mock fallback if: real WS is disabled OR ws is disconnected/errored
    const shouldUseMock =
      !config.features.useRealWebSocket ||
      wsStatus === "disconnected" ||
      wsStatus === "error";

    if (!streamActive || !shouldUseMock) return;

    const timer = setInterval(addMockActivity, 4500);
    return () => clearInterval(timer);
  }, [streamActive, wsStatus, addMockActivity]);

  return (
    <PortalLayout>
      <div className="space-y-8 max-w-6xl">
        
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 bg-red-950/40 border border-red-500/20 text-red-400 animate-pulse rounded">
                Live Broadcast
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                <Radio className="h-6 w-6 text-brand-purple" />
                Real-Time Event Stream
              </h2>
            </div>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Live intelligence feed displaying dev registrations, submissions, and regional tech activity.
            </p>
          </div>

          <button
            onClick={() => setStreamActive(!streamActive)}
            className={`px-4 py-2 text-[10px] font-extrabold uppercase tracking-wider transition-all rounded-lg flex items-center gap-1.5 ${
              streamActive
                ? "bg-brand-purple/10 border border-brand-purple/30 text-brand-purple"
                : "bg-slate-900 border border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${streamActive ? "bg-brand-purple animate-ping" : "bg-slate-600"}`} />
            {streamActive ? "Stream Connected" : "Stream Paused"}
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
    </PortalLayout>
  );
}
