"use client";

import KnowledgeResourceCard from "@/components/shared/KnowledgeResourceCard";
import Link from "next/link";
import { BookOpen, Compass, Search, Info } from "lucide-react";
import { useState } from "react";

export default function DeveloperKnowledgeHub() {
  const [filterQuery, setFilterQuery] = useState("");

  const resourcesData = [
    {
      id: "1",
      title: "Mastering Next.js 15 & Monorepos",
      category: "Frontend Architecture",
      type: "Course",
      difficulty: "Advanced" as const,
      rating: 4.9,
      duration: "12 Hours",
      enrolledCount: 1420,
      image: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=400&q=80",
    },
    {
      id: "2",
      title: "Systems Engineering with Rust WASM",
      category: "Systems & Web3",
      type: "Tutorial",
      difficulty: "Advanced" as const,
      rating: 4.8,
      duration: "4 Hours",
      enrolledCount: 890,
      image: "https://images.unsplash.com/photo-1607799279861-4dd421887fb3?auto=format&fit=crop&w=400&q=80",
    },
    {
      id: "3",
      title: "Solidity Auditing & Gas Optimization",
      category: "Web3 Smart Contracts",
      type: "Roadmap",
      difficulty: "Intermediate" as const,
      rating: 4.7,
      duration: "6 Hours",
      enrolledCount: 650,
      image: "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=400&q=80",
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
              Live backend data for learning tracks and progress is not yet connected. Showing static sample resources.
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
              <BookOpen className="h-6 w-6 text-brand-blue" />
              Developer Knowledge Hub
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Curated preparation tracks, learning paths, and expert-crafted guides for Pune hackathon preparation.
            </p>
          </div>

          {/* Quick Search */}
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search resource tracks..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none text-xs font-semibold"
            />
          </div>
        </section>

        {/* Resources Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Main columns for resource grids */}
          <div className="lg:col-span-8 space-y-6">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Available Preparation Materials</span>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {resourcesData.map((res) => (
                <KnowledgeResourceCard key={res.id} resource={res} />
              ))}
            </div>
          </div>

          {/* Sidebar study milestones */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* AI Learning path recommendation */}
            <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">AI Growth Assistant</span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Next Recommended Topic</h4>
              <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">
                To maximize your Pune Tech Nexus registration eligibility, complete the **Systems Engineering with Rust WASM** track first.
              </p>

              <button className="w-full py-2 bg-gradient-to-tr from-brand-indigo to-brand-blue text-white text-[9px] font-extrabold uppercase tracking-wider rounded-lg flex items-center justify-center gap-1">
                Start Learning Now
              </button>
            </div>

            {/* Hub statistics */}
            <div className="glass-panel p-5 bg-[#121826] border border-white/5 rounded-2xl space-y-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-brand-purple" /> Active Guild Learning
              </h4>

              <div className="space-y-3">
                <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-[10px] font-bold text-slate-400">
                  <span>Courses Enrolled</span>
                  <span className="text-brand-blue">3 Active</span>
                </div>

                <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-[10px] font-bold text-slate-400">
                  <span>Total Certification Points</span>
                  <span className="text-brand-emerald">480 XP</span>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </>
  );
}
