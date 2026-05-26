"use client";

import PortalLayout from "@/components/PortalLayout";
import { Sparkles, Brain, MapPin, Award, CheckCircle, BarChart3, Bookmark, RotateCw, Play, ArrowRight, Eye, ShieldAlert, Cpu } from "lucide-react";
import Link from "next/link";
import { useState, useMemo } from "react";

interface RecommendedPosition {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  whyRecommended: string;
  tags: string[];
  salaryRange: string;
  commute: string;
  tabCategory: "best" | "trending" | "skills";
}

export default function Recommendations() {
  const [activeTab, setActiveTab] = useState<"best" | "trending" | "skills">("best");
  const [appliedJobs, setAppliedJobs] = useState<string[]>([]);
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);

  const positions: RecommendedPosition[] = [
    {
      id: "job-1",
      title: "Senior Full Stack Engineer",
      company: "Nexus Dynamics",
      location: "San Francisco, CA (Hybrid)",
      type: "Full-Time",
      whyRecommended: "Matches your Python & React stack perfectly. Alignment with your preferred scale (Series B).",
      tags: ["Python", "React", "PostgreSQL", "git"],
      salaryRange: "$160k - $190k",
      commute: "25 min commute",
      tabCategory: "best",
    },
    {
      id: "job-2",
      title: "Data Engineering Lead",
      company: "Quantum Metrics",
      location: "Remote",
      type: "Contract",
      whyRecommended: "Leverages your advanced pipeline processing expertise in machine learning databases.",
      tags: ["Python", "PyTorch", "Kubernetes", "AWS"],
      salaryRange: "$180k - $210k",
      commute: "No commute",
      tabCategory: "best",
    },
    {
      id: "job-3",
      title: "AI Product Engineer",
      company: "Innovate AI",
      location: "Kothrud, Pune (On-site)",
      type: "Full-Time",
      whyRecommended: "Matches your generative AI focus skills. High growth opportunity near your zone.",
      tags: ["PyTorch", "React", "LangChain"],
      salaryRange: "₹24L - ₹32L",
      commute: "15 min commute",
      tabCategory: "trending",
    },
    {
      id: "job-4",
      title: "Distributed Systems Architect",
      company: "Core Cloud Systems",
      location: "Hinjewadi Phase 2 (Hybrid)",
      type: "Full-Time",
      whyRecommended: "Synergy with your advanced System Architecture focus parameters.",
      tags: ["Docker", "Kubernetes", "AWS", "Rust"],
      salaryRange: "₹36L - ₹45L",
      commute: "30 min commute",
      tabCategory: "skills",
    }
  ];

  const filteredPositions = useMemo(() => {
    return positions.filter(pos => pos.tabCategory === activeTab);
  }, [activeTab]);

  const handleApply = (id: string) => {
    setApplyingJobId(id);
    setTimeout(() => {
      setAppliedJobs([...appliedJobs, id]);
      setApplyingJobId(null);
    }, 1200);
  };

  return (
    <PortalLayout>
      <div className="space-y-6 max-w-6xl">
        
        {/* Main split grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: Main Matches Dashboard & Positions List */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Welcome back banner card */}
            <div className="glass-panel rounded-2xl border border-white/5 bg-gradient-to-r from-[#0c1328] via-[#0d1324] to-[#070a13] p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
              <div className="space-y-3 flex-1 text-center md:text-left">
                <h2 className="text-3xl font-extrabold tracking-tight text-white">Welcome back, Alex</h2>
                <p className="text-xs text-slate-400 font-medium leading-relaxed max-w-md">
                  System intelligence indicates a high probability of matching with premium opportunities today based on your recent activity.
                </p>
              </div>

              {/* Glowing circular score ring gauge */}
              <div className="relative h-28 w-28 rounded-full border-4 border-slate-900 bg-slate-950 flex flex-col items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(59,130,246,0.1)]">
                
                {/* SVG circular track border */}
                <svg className="absolute inset-0 h-full w-full -rotate-90">
                  <circle
                    cx="56"
                    cy="56"
                    r="50"
                    fill="none"
                    stroke="url(#blue-purple-grad)"
                    strokeWidth="4"
                    strokeDasharray="314"
                    strokeDashoffset="18" // Represents 94% score
                    className="stroke-[4] rounded-full"
                  />
                  <defs>
                    <linearGradient id="blue-purple-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#a855f7" />
                    </linearGradient>
                  </defs>
                </svg>

                <span className="text-2xl font-mono font-extrabold bg-gradient-to-r from-brand-blue to-brand-purple bg-clip-text text-transparent leading-none">
                  94%
                </span>
                <span className="text-[7px] text-slate-500 font-bold uppercase mt-1">Matched Score</span>
                <span className="text-[7px] text-brand-emerald font-semibold uppercase mt-0.5">+2.4% last week</span>
              </div>
            </div>

            {/* Horizontal Navigation tab bar */}
            <div className="flex bg-[#090f1d] p-0.5 rounded-xl border border-white/5 max-w-md">
              {[
                { id: "best", label: "Best Matches" },
                { id: "trending", label: "Trending Near You" },
                { id: "skills", label: "Based on Your Skills" }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex-1 py-2 text-center text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${
                    activeTab === tab.id
                      ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10 shadow-sm"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Scrolling Positions list */}
            <div className="space-y-4">
              {filteredPositions.map((pos) => {
                const isApplying = applyingJobId === pos.id;
                const isApplied = appliedJobs.includes(pos.id);

                return (
                  <div
                    key={pos.id}
                    className="glass-panel rounded-2xl p-6 border border-white/5 hover:border-slate-800 transition-colors flex flex-col justify-between gap-5 relative group"
                  >
                    <div className="flex justify-between items-start gap-4">
                      
                      <div className="space-y-3">
                        <div className="space-y-1">
                          <h3 className="text-base font-bold text-white tracking-wide leading-snug group-hover:text-brand-blue transition-colors">
                            {pos.title}
                          </h3>
                          <p className="text-xs text-slate-400 font-semibold tracking-wide">
                            {pos.company} • <span className="text-slate-500">{pos.location}</span>
                          </p>
                        </div>

                        {/* Why recommended advice block */}
                        <div className="flex items-start gap-2.5 p-3.5 bg-[#0d1527] border border-brand-blue/10 rounded-xl text-[10px] leading-relaxed font-semibold text-brand-blue">
                          <Brain className="h-4 w-4 text-brand-purple flex-shrink-0 mt-0.5 animate-pulse" />
                          <span>
                            <strong>Why Recommended:</strong> {pos.whyRecommended}
                          </span>
                        </div>

                        {/* Tags */}
                        <div className="flex flex-wrap gap-2 pt-1">
                          {pos.tags.map((tag) => (
                            <span
                              key={tag}
                              className="text-[9px] bg-slate-900 border border-white/5 text-slate-300 font-mono px-2 py-0.5 rounded"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                      </div>

                      <button className="text-slate-500 hover:text-brand-blue transition-colors flex-shrink-0">
                        <Bookmark className="h-4.5 w-4.5" />
                      </button>

                    </div>

                    {/* Footer Specifications & Quick Apply action */}
                    <div className="pt-4 border-t border-white/5 flex items-center justify-between text-xs text-slate-400">
                      
                      <div className="flex items-center gap-3 font-semibold">
                        <span className="text-slate-200">{pos.salaryRange}</span>
                        <span className="text-slate-600">•</span>
                        <span>{pos.commute}</span>
                      </div>

                      <button
                        onClick={() => handleApply(pos.id)}
                        disabled={isApplying || isApplied}
                        className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all flex items-center gap-1.5 ${
                          isApplied
                            ? "bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald"
                            : "bg-gradient-to-r from-brand-indigo to-brand-blue text-white shadow-md shadow-brand-indigo/15 hover:shadow-brand-indigo/25"
                        }`}
                      >
                        {isApplying ? (
                          <>
                            <RotateCw className="h-3.5 w-3.5 animate-spin" />
                            Sending CV...
                          </>
                        ) : isApplied ? (
                          <>
                            <CheckCircle className="h-3.5 w-3.5" />
                            Applied
                          </>
                        ) : (
                          "Quick Apply"
                        )}
                      </button>

                    </div>

                  </div>
                );
              })}
            </div>

          </div>

          {/* RIGHT COLUMN: AI Insights, Skill Vectors & Stats widgets */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* AI Insights Card */}
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block border-b border-white/5 pb-2">
                AI Insights
              </span>

              <div className="space-y-4 pt-1">
                
                <div className="space-y-1.5">
                  <h5 className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">
                    Market Demand
                  </h5>
                  <p className="text-[10px] text-slate-400 font-semibold leading-relaxed">
                    High demand for <strong className="text-slate-200">Python engineers</strong> in Fintech sector. <span className="text-brand-emerald">+15% open roles</span>.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <h5 className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">
                    Skill Synergy
                  </h5>
                  <p className="text-[10px] text-slate-400 font-semibold leading-relaxed">
                    Combining <strong className="text-slate-200">React</strong> with current backend skills increases top-tier matches by <span className="text-brand-blue">40%</span>.
                  </p>
                </div>

              </div>

              <Link
                href="/discover"
                className="text-[9px] font-extrabold uppercase tracking-wider text-brand-blue hover:text-brand-purple transition-all inline-flex items-center gap-1 pt-2"
              >
                View Full Analysis
                <ArrowRight className="h-3 w-3" />
              </Link>

            </div>

            {/* Skill Vectors Card */}
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block border-b border-white/5 pb-2">
                Skill Vectors
              </span>

              {/* Capability status bars */}
              <div className="space-y-3 pt-1">
                
                <div className="flex items-center justify-between text-[10px] font-semibold">
                  <span className="text-slate-400">Cloud Architecture (AWS)</span>
                  <span className="text-brand-emerald uppercase tracking-widest text-[9px] font-bold">Optimized</span>
                </div>

                <div className="flex items-center justify-between text-[10px] font-semibold">
                  <span className="text-slate-400">System Design</span>
                  <span className="text-brand-blue uppercase tracking-widest text-[9px] font-bold">Developing</span>
                </div>

                {/* Gap detected */}
                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                  <span className="text-slate-600 line-through">Go (Golang)</span>
                  <span className="text-brand-pink uppercase tracking-widest text-[9px] font-extrabold">Gap Detected</span>
                </div>

              </div>

              <button className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 hover:text-white transition-all inline-flex items-center gap-1 pt-2">
                View Learning Paths
                <ArrowRight className="h-3 w-3" />
              </button>

            </div>

            {/* Profile Impact counters Card */}
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block border-b border-white/5 pb-2">
                Profile Impact
              </span>

              <div className="grid grid-cols-2 gap-4 pt-1">
                
                <div className="p-3 bg-[#090e19] border border-white/5 rounded-xl space-y-1">
                  <span className="text-2xl font-mono font-extrabold text-white">142</span>
                  <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500 block">
                    Profile Views
                  </span>
                  <span className="text-[8px] text-brand-emerald font-semibold block">+12% this week</span>
                </div>

                <div className="p-3 bg-[#090e19] border border-white/5 rounded-xl space-y-1">
                  <span className="text-2xl font-mono font-extrabold text-white">18</span>
                  <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500 block">
                    Search Appearances
                  </span>
                  <span className="text-[8px] text-brand-emerald font-semibold block">+3 today</span>
                </div>

              </div>

            </div>

            {/* AI Command Center (Premium Ops - Contextual Command center placement) */}
            <div className="glass-panel rounded-2xl p-5 border border-brand-indigo/10 bg-gradient-to-br from-[#0c1328] to-[#070a13] space-y-4 shadow-lg">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-brand-purple block animate-pulse">
                Power User Operations
              </span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                AI Command Center
              </h4>
              <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">
                Access platform-wide scraping nodes, API telemetry, and regional developer matching metrics in real time.
              </p>
              <Link
                href="/command-center"
                className="w-full py-2 bg-brand-purple/10 hover:bg-brand-purple/20 text-[9.5px] font-extrabold uppercase tracking-wider text-brand-purple hover:text-white rounded-lg border border-brand-purple/20 transition-all flex items-center justify-center gap-1.5"
              >
                <Cpu className="h-3.5 w-3.5" />
                Launch Command Center
              </Link>
            </div>

          </div>

        </div>

      </div>
    </PortalLayout>
  );
}
