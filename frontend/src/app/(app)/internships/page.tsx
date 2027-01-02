"use client";

import InternshipCard from "@/components/shared/InternshipCard";
import CompanyProfileCard from "@/components/shared/CompanyProfileCard";
import Link from "next/link";
import { useState } from "react";
import { Briefcase, Building2, Search, Info } from "lucide-react";

export default function InternshipPlacementPortal() {
  const [filterQuery, setFilterQuery] = useState("");
  const [activeSegment, setActiveSegment] = useState<"internships" | "placements" | "companies">("internships");

  // Mock placement list data
  const jobsData = [
    {
      id: "1",
      company: "Symantec Security Labs",
      logo: "S",
      role: "AI Security Engineering Intern",
      location: "Baner, Pune (Hybrid)",
      stipend: "₹45,000 / month",
      type: "6 Months",
      skills: ["PyTorch", "RAG Pipeline", "Next.js", "Docker"],
      aiScore: 98,
      deadline: "Oct 15, 2026",
    },
    {
      id: "2",
      company: "Persistent Systems",
      logo: "P",
      role: "Distributed Core Backend Engineer",
      location: "Senapati Bapat Road, Pune (On-site)",
      stipend: "₹35,000 / month",
      type: "3 Months",
      skills: ["Go / Rust", "Kafka", "PostgreSQL", "Systems"],
      aiScore: 88,
      deadline: "Oct 28, 2026",
    },
  ];

  const companiesData = [
    {
      name: "TATA Consultancy Services (TCS Innovation)",
      industry: "Enterprise AI & Research",
      employees: "10,000+ Pune Base",
      culture: ["Hybrid", "Deep-Tech", "Research Guilds"],
      activeOpenings: 12,
      demandTrend: [
        { skill: "Machine Learning (RAG)", value: 92 },
        { skill: "Systems Programming", value: 75 },
      ],
      hiringRating: 4.8,
    },
    {
      name: "Cognizant Tech Solutions",
      industry: "Digital Engineering Solutions",
      employees: "5,000+ Hinjawadi Base",
      culture: ["Flexible", "Innovation Labs", "Startup Vibe"],
      activeOpenings: 8,
      demandTrend: [
        { skill: "Typescript / Next.js", value: 85 },
        { skill: "Cloud Kubernetes", value: 70 },
      ],
      hiringRating: 4.6,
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
              Live backend data for internships, placements, and partner companies is not yet connected. Showing static sample listings.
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
              <Briefcase className="h-6 w-6 text-brand-blue" />
              Internship & Placement Portal
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Ecosystem-scale hiring pipelines, placement drives, and company demand trends localized in Pune.
            </p>
          </div>

          {/* Quick Filter */}
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search jobs or companies..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none text-xs font-semibold"
            />
          </div>
        </section>

        {/* Portal Segments nav */}
        <nav className="flex bg-[#090f1d] p-0.5 rounded-xl border border-white/5 max-w-md">
          {(["internships", "placements", "companies"] as const).map((seg) => (
            <button
              key={seg}
              onClick={() => setActiveSegment(seg)}
              className={`flex-1 py-2 text-center text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${
                activeSegment === seg
                  ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10 shadow-sm"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {seg}
            </button>
          ))}
        </nav>

        {/* Core Layout split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Main Listings Grid */}
          <div className="lg:col-span-8 space-y-6">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">
              {activeSegment === "companies" ? "Verified Partner Companies" : "Hiring Pipelines & Openings"}
            </span>

            {activeSegment === "companies" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {companiesData.map((company, index) => (
                  <CompanyProfileCard key={index} company={company} />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {jobsData.map((job) => (
                  <InternshipCard key={job.id} job={job} />
                ))}
              </div>
            )}
          </div>

          {/* Sidebar analytics & tools */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* AI Resume Match Panel */}
            <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Resume Audit</span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">AI Hiring Optimizer</h4>
              <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">
                Upload your latest PDF resume to verify alignment with Hinjawadi & Baner tech park openings automatically.
              </p>

              <div className="p-4 border-2 border-dashed border-white/5 rounded-xl text-center hover:border-brand-blue/20 transition-all cursor-pointer">
                <span className="text-[10px] font-bold text-brand-blue uppercase">Select Resume File</span>
              </div>
            </div>

            {/* Placement Drive metrics */}
            <div className="glass-panel p-5 bg-[#121826] border border-white/5 rounded-2xl space-y-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-brand-purple" /> Active Placement Partners
              </h4>

              <div className="space-y-3">
                <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1">
                    <span>COEP Technological Univ</span>
                    <span className="text-brand-emerald">22 Drives</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-emerald" style={{ width: "85%" }} />
                  </div>
                </div>

                <div className="p-3 bg-[#0c1020] border border-white/5 rounded-xl">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1">
                    <span>MIT-WPU Kothrud</span>
                    <span className="text-brand-purple">14 Drives</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-purple" style={{ width: "65%" }} />
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </>
  );
}
