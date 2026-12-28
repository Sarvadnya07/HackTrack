"use client";

import GlobalCommunityCard from "@/components/shared/GlobalCommunityCard";
import Link from "next/link";
import { Users, Search, Info } from "lucide-react";
import { useState } from "react";

export default function GlobalCommunityEcosystem() {
  const [filterQuery, setFilterQuery] = useState("");

  const guildsData = [
    {
      name: "Pune AI & Deep Learning Guild",
      avatar: "🧠",
      description: "Dedicated to local AI research, vector index optimizations, and localized LLM inference. Hosts weekly buildathons.",
      membersCount: 2420,
      activeCount: 140,
      interest: "AI / ML Research",
      region: "Ecosystem Core",
      pinnedTopic: "How do we host RAG APIs under 20ms using local models in Hinjawadi tech labs?",
    },
    {
      name: "Pune Rust & High-Perf Systems",
      avatar: "⚙️",
      description: "Focus on bare metal performance, custom scraper proxy routing, and distributed queues. Highly prioritized by Pune tech companies.",
      membersCount: 1120,
      activeCount: 65,
      interest: "Systems Programming",
      region: "Ecosystem East",
      pinnedTopic: "Refactoring standard Python Celery queues to pure Rust consumers: lessons learned.",
    },
  ];

  return (
    <>
      <div className="space-y-8 max-w-6xl">
        {/* Preview / Sample Data Notice */}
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
              Live backend data for community guilds and leaderboards is not yet connected. Showing static sample entries.
            </p>
          </div>
          <Link
            href="/discover"
            className="shrink-0 self-start sm:self-center text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 transition-colors"
          >
            Browse live events
          </Link>
        </div>
        
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Users className="h-6 w-6 text-brand-blue" />
              Global Community Ecosystem
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Connect with specialized interest guilds, discuss deep tech, and compete in collaborative team matching.
            </p>
          </div>

          {/* Quick Search */}
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search tech guilds..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none text-xs font-semibold"
            />
          </div>
        </section>

        {/* Guilds listings */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Main columns */}
          <div className="lg:col-span-8 space-y-6">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Verified Interest Guilds</span>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {guildsData.map((guild, idx) => (
                <GlobalCommunityCard key={idx} guild={guild} />
              ))}
            </div>
          </div>

          {/* Sidebar community leaderboard */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Top Guild Contributors */}
            <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Leaderboard</span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Top Contributors</h4>

              <div className="space-y-3 pt-2">
                {[
                  { name: "Pratik Patwardhan", score: "2480 XP", rank: "1" },
                  { name: "Samiksha Deshmukh", score: "1920 XP", rank: "2" },
                  { name: "Amit Ranade", score: "1540 XP", rank: "3" },
                ].map((c, idx) => (
                  <div key={idx} className="p-3 bg-[#090f1d] border border-white/5 rounded-xl flex justify-between items-center text-[10px] font-bold text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="text-brand-purple font-mono font-extrabold">#{c.rank}</span>
                      <span>{c.name}</span>
                    </div>
                    <span className="text-brand-blue font-mono">{c.score}</span>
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
