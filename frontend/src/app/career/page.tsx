"use client";

import PortalLayout from "@/components/PortalLayout";
import { 
  Compass, 
  BarChart3, 
  TrendingUp, 
  Plus, 
  Lock, 
  Sparkles, 
  Award, 
  Calendar, 
  ChevronRight, 
  FileText, 
  RefreshCw, 
  ArrowRight,
  ShieldAlert,
  Download,
  Users,
  MapPin,
  SlidersHorizontal
} from "lucide-react";
import { useState, useMemo } from "react";

export default function CareerAI() {
  const [activeSubTab, setActiveSubTab] = useState<"gaps" | "resume" | "orbit">("gaps");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [criticalPythonAdded, setCriticalPythonAdded] = useState(false);
  const [criticalSolidityAdded, setCriticalSolidityAdded] = useState(false);

  // Skill matrix density cells
  const demandMatrix = [
    { industry: "FinTech", React: 40, Python: 85, Rust: 95, AWS: 70, Docker: 75, Go: 80 },
    { industry: "SaaS", React: 85, Python: 70, Rust: 60, AWS: 90, Docker: 80, Go: 75 },
    { industry: "EdTech", React: 90, Python: 60, Rust: 30, AWS: 65, Docker: 50, Go: 40 },
    { industry: "AutoTech", React: 50, Python: 75, Rust: 80, AWS: 75, Docker: 85, Go: 70 }
  ];

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1200);
  };

  return (
    <PortalLayout>
      <div className="space-y-8 max-w-6xl">
        
        {/* Navigation Tabs for the Suite */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white">Career Intelligence</h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Predictive skill trajectory modeling, resume credibility evaluation, and localized demand indexing.
            </p>
          </div>

          <div className="flex bg-[#090f1d] p-0.5 rounded-xl border border-white/5">
            {[
              { id: "gaps", label: "Skill Gaps" },
              { id: "resume", label: "Resume Impact" },
              { id: "orbit", label: "Career Orbit" }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as any)}
                className={`py-2 px-4 text-center text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${
                  activeSubTab === tab.id
                    ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10 shadow-sm"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {/* ========================================================================= */}
        {/* VIEW 1: SKILL GAPS */}
        {/* ========================================================================= */}
        {activeSubTab === "gaps" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-white tracking-wide">Skill Gap Analytics</h3>
                <p className="text-xs font-semibold text-slate-400">
                  Real-time analysis of your technical stack against current market demands and upcoming hackathon requirements.
                </p>
              </div>
              <button className="px-4 py-2 bg-slate-900 border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-wider text-slate-300 rounded-lg flex items-center gap-1.5 transition-colors">
                <Download className="h-3.5 w-3.5" />
                Export Report
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              
              {/* Stack comparison graph mockup */}
              <div className="lg:col-span-8 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96">
                <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-3">
                  <span>Market Demand vs Current Stack</span>
                  <div className="flex gap-2">
                    <span className="text-[9px] bg-slate-900 px-2 py-0.5 rounded border border-white/5">Tech</span>
                    <span className="text-[9px] bg-slate-900 px-2 py-0.5 rounded border border-white/5">Web3</span>
                  </div>
                </div>

                {/* SVG Visual Bar Graph */}
                <div className="flex-1 flex items-end justify-between px-6 pt-10 pb-6 relative min-h-0">
                  
                  {/* Grid Lines */}
                  <div className="absolute inset-x-0 top-1/4 border-t border-white/5 pointer-events-none" />
                  <div className="absolute inset-x-0 top-2/4 border-t border-white/5 pointer-events-none" />
                  <div className="absolute inset-x-0 top-3/4 border-t border-white/5 pointer-events-none" />

                  {[
                    { name: "React", demand: 90, prof: 75 },
                    { name: "Rust", demand: 75, prof: 60 },
                    { name: "Python", demand: 85, prof: 30 },
                    { name: "Solidity", demand: 65, prof: 40 },
                    { name: "Go", demand: 80, prof: 50 }
                  ].map((bar) => (
                    <div key={bar.name} className="flex flex-col items-center gap-3 w-16 relative group cursor-pointer">
                      
                      {/* Interactive Popover */}
                      <div className="absolute -top-12 z-20 hidden group-hover:flex flex-col bg-[#090f1d] border border-white/5 rounded-lg p-2 text-[8px] font-mono font-bold leading-normal w-24">
                        <span className="text-slate-400">Demand: {bar.demand}%</span>
                        <span className="text-brand-blue">Proficiency: {bar.prof}%</span>
                      </div>

                      <div className="flex gap-1.5 items-end h-40">
                        {/* Demand bar (light blue) */}
                        <div
                          className="w-4 bg-brand-blue/20 border border-brand-blue/30 rounded-t-sm transition-all"
                          style={{ height: `${bar.demand}%` }}
                        />
                        {/* Proficiency bar (solid purple) */}
                        <div
                          className="w-4 bg-gradient-to-t from-brand-indigo to-brand-purple rounded-t-sm transition-all shadow-[0_0_8px_rgba(168,85,247,0.3)]"
                          style={{ height: `${bar.prof}%` }}
                        />
                      </div>

                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wide">
                        {bar.name}
                      </span>
                    </div>
                  ))}

                </div>

                {/* Graph Legend */}
                <div className="flex justify-center gap-6 text-[9px] font-bold uppercase tracking-widest text-slate-500 border-t border-white/5 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brand-blue/30 border border-brand-blue/60" />
                    Market Demand
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brand-purple shadow-[0_0_6px_rgba(168,85,247,0.8)]" />
                    Your Proficiency
                  </div>
                </div>

              </div>

              {/* Critical gaps panel */}
              <div className="lg:col-span-4 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96 bg-gradient-to-br from-[#0c1328] to-[#070a13]">
                
                <div className="space-y-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2.5 flex items-center gap-2">
                    <ShieldAlert className="h-4.5 w-4.5 text-brand-pink animate-pulse" />
                    Critical Gaps
                  </span>

                  <p className="text-[10px] text-slate-500 font-semibold tracking-wide">
                    High demand skills where your proficiency is currently low compared to target roles.
                  </p>

                  <div className="space-y-3 pt-2">
                    {/* Item 1 */}
                    <div className="p-3 bg-[#090e19] border border-white/5 rounded-xl flex items-center justify-between">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-slate-200">Python (AI/ML)</h4>
                        <span className="text-[9px] font-bold text-brand-pink uppercase tracking-wider flex items-center gap-1">
                          ↳ 75% gap
                        </span>
                      </div>
                      <button
                        onClick={() => setCriticalPythonAdded(!criticalPythonAdded)}
                        className={`h-7 w-7 rounded-lg border transition-all flex items-center justify-center ${
                          criticalPythonAdded 
                            ? "bg-brand-emerald/10 border-brand-emerald/20 text-brand-emerald" 
                            : "bg-slate-900 border-white/5 text-slate-400 hover:text-white hover:border-slate-800"
                        }`}
                      >
                        <Plus className={`h-4 w-4 transition-transform duration-300 ${
                          criticalPythonAdded ? "rotate-45" : ""
                        }`} />
                      </button>
                    </div>

                    {/* Item 2 */}
                    <div className="p-3 bg-[#090e19] border border-white/5 rounded-xl flex items-center justify-between">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-slate-200">Solidity</h4>
                        <span className="text-[9px] font-bold text-brand-pink uppercase tracking-wider flex items-center gap-1">
                          ↳ 40% gap
                        </span>
                      </div>
                      <button
                        onClick={() => setCriticalSolidityAdded(!criticalSolidityAdded)}
                        className={`h-7 w-7 rounded-lg border transition-all flex items-center justify-center ${
                          criticalSolidityAdded 
                            ? "bg-brand-emerald/10 border-brand-emerald/20 text-brand-emerald" 
                            : "bg-slate-900 border-white/5 text-slate-400 hover:text-white hover:border-slate-800"
                        }`}
                      >
                        <Plus className={`h-4 w-4 transition-transform duration-300 ${
                          criticalSolidityAdded ? "rotate-45" : ""
                        }`} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="text-[9px] font-medium text-slate-500 tracking-wide text-center">
                  * Click + to inject into your strategic learning paths
                </div>

              </div>

            </div>

            {/* Recommended Learning Path steps */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2.5 block">
                Recommended Learning Path
              </span>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-1">
                
                {/* Step 1 (Active) */}
                <div className="p-5 bg-[#090e19] border border-brand-blue/10 rounded-xl relative overflow-hidden group">
                  <div className="absolute top-3 right-3 h-5 w-5 rounded-full bg-brand-blue/15 text-brand-blue flex items-center justify-center font-mono text-[9px] font-extrabold shadow-[0_0_8px_rgba(59,130,246,0.2)]">
                    1
                  </div>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-slate-100 tracking-wide group-hover:text-brand-blue transition-colors">
                        Advanced Python Concepts
                      </h4>
                      <p className="text-[10px] text-slate-400 font-normal leading-relaxed">
                        Targeted modules for AI integration common in upcoming Tier 1 hackathons.
                      </p>
                    </div>

                    <div className="flex justify-between items-center pt-2 text-[9px] font-semibold">
                      <span className="text-slate-500">Est: 12 hrs</span>
                      <button className="text-brand-blue hover:text-brand-purple flex items-center gap-0.5 font-bold uppercase tracking-wider">
                        Start
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Step 2 (Locked) */}
                <div className="p-5 bg-slate-900/60 border border-white/5 text-slate-500 rounded-xl relative flex flex-col justify-between">
                  <div className="absolute top-3 right-3 text-slate-600">
                    <Lock className="h-3.5 w-3.5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-400">Smart Contract Security</h4>
                    <p className="text-[10px] text-slate-600 leading-relaxed font-normal">
                      Bridging the Solidity gap with focused security auditing practices.
                    </p>
                  </div>
                  <div className="pt-4 text-[9px] font-bold text-slate-600 uppercase tracking-wider">
                    Est: 8 hrs
                  </div>
                </div>

                {/* Step 3 (Locked) */}
                <div className="p-5 bg-slate-900/60 border border-white/5 text-slate-500 rounded-xl relative flex flex-col justify-between">
                  <div className="absolute top-3 right-3 text-slate-600">
                    <Lock className="h-3.5 w-3.5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-400">Applied Rust in Web3</h4>
                    <p className="text-[10px] text-slate-600 leading-relaxed font-normal">
                      Building scalable nodes and high-performance indexing solutions.
                    </p>
                  </div>
                  <div className="pt-4 text-[9px] font-bold text-slate-600 uppercase tracking-wider">
                    Est: 20 hrs
                  </div>
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 2: RESUME IMPACT */}
        {/* ========================================================================= */}
        {activeSubTab === "resume" && (
          <div className="space-y-6">
            
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold tracking-widest uppercase px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                    LIVE ANALYSIS
                  </span>
                  <span className="text-[9px] text-slate-500 font-semibold tracking-wide">Last updated: Just now</span>
                </div>
                <h3 className="text-xl font-bold text-white tracking-wide">Resume Impact & Growth</h3>
                <p className="text-xs font-semibold text-slate-400">
                  Holistic evaluation of your technical footprint, leadership credibility, and market velocity.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button className="px-3.5 py-2 bg-slate-900 border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-wider text-slate-300 rounded-lg flex items-center gap-1.5 transition-colors">
                  <Download className="h-3.5 w-3.5" />
                  Export Data
                </button>
                <button
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="px-3.5 py-2 bg-slate-900 border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-wider text-slate-300 rounded-lg flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-brand-blue" : ""}`} />
                  {isRefreshing ? "Refreshing..." : "Refresh Analysis"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              
              {/* Strength Score block */}
              <div className="glass-panel rounded-2xl p-6 border border-white/5 flex flex-col items-center justify-between h-96 text-center">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-2 w-full block text-left">
                  Strength Score
                </span>

                <div className="relative h-32 w-32 rounded-full border-4 border-slate-900 flex flex-col items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.1)]">
                  <svg className="absolute inset-0 h-full w-full -rotate-90">
                    <circle
                      cx="64"
                      cy="64"
                      r="58"
                      fill="none"
                      stroke="#3b82f6"
                      strokeWidth="4"
                      strokeDasharray="364"
                      strokeDashoffset="47" // 87% progress
                      className="stroke-[4] rounded-full"
                    />
                  </svg>
                  <span className="text-4xl font-mono font-extrabold text-white">87</span>
                  <span className="text-[8px] font-bold uppercase tracking-widest text-brand-blue mt-1">TOP 5%</span>
                </div>

                <p className="text-[10px] text-slate-400 font-semibold leading-relaxed max-w-[200px]">
                  Your profile indicates exceptional readiness for Senior Machine Learning roles.
                </p>
              </div>

              {/* Skill credibility list */}
              <div className="glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96">
                <div className="flex justify-between items-center border-b border-white/5 pb-2.5 w-full">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Skill Credibility
                  </span>
                  <button className="text-[9px] font-bold uppercase tracking-wider text-brand-blue">
                    View All
                  </button>
                </div>

                <div className="space-y-4 flex-1 pt-4">
                  {[
                    { name: "Python / PyTorch", val: 94 },
                    { name: "System Architecture", val: 88 },
                    { name: "Distributed Systems", val: 82 },
                    { name: "React / Next.js", val: 75 }
                  ].map((skill) => (
                    <div key={skill.name} className="space-y-1.5">
                      <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                        <span>{skill.name}</span>
                        <span className="font-mono text-slate-300 font-bold">{skill.val}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-brand-blue to-brand-purple rounded-full" style={{ width: `${skill.val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Capability Radar diagram mockup */}
              <div className="glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96 relative">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2 w-full block">
                  Capability Radar
                </span>

                <div className="flex-1 flex items-center justify-center relative min-h-0 py-4">
                  {/* SVG Pentagon Radar Overlay */}
                  <svg className="w-40 h-40 opacity-70" viewBox="0 0 100 100">
                    {/* Background Radar grids */}
                    <polygon points="50,5 95,38 78,90 22,90 5,38" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                    <polygon points="50,20 83,44 70,80 30,80 17,44" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                    <polygon points="50,35 69,49 61,70 39,70 31,49" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                    
                    {/* Active skill polygon (glowing purple/blue shape) */}
                    <polygon
                      points="50,15 88,41 68,78 35,65 24,40"
                      fill="rgba(79,70,229,0.15)"
                      stroke="#8b5cf6"
                      strokeWidth="1.5"
                      className="shadow-lg shadow-brand-purple/20"
                    />

                    {/* Nodes pinpoint */}
                    <circle cx="50" cy="15" r="2" fill="#3b82f6" />
                    <circle cx="88" cy="41" r="2" fill="#a855f7" />
                    <circle cx="68" cy="78" r="2" fill="#3b82f6" />
                    <circle cx="35" cy="65" r="2" fill="#a855f7" />
                    <circle cx="24" cy="40" r="2" fill="#3b82f6" />
                  </svg>
                </div>
              </div>

            </div>

            {/* Growth velocity timeline & AI insights split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Growth timeline */}
              <div className="lg:col-span-8 glass-panel rounded-2xl p-6 border border-white/5 space-y-6">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2.5 block">
                  Growth Velocity
                </span>

                <div className="relative pl-8 space-y-6 border-l border-white/5 ml-3">
                  
                  {/* Timeline 1 */}
                  <div className="relative space-y-1">
                    <span className="absolute -left-[38px] top-1 h-3.5 w-3.5 rounded-full bg-brand-blue border-4 border-[#070a13] shadow-[0_0_8px_rgba(59,130,246,0.8)]" />
                    <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-widest text-slate-500">
                      <span>Q3 2024</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-brand-blue">Architecture</span>
                    </div>
                    <h4 className="text-xs font-bold text-slate-200">Led Microservices Migration</h4>
                    <p className="text-[10px] text-slate-400 font-normal leading-relaxed">
                      Successfully transitioned monolithic core to 12 distinct microservices, reducing latency by 40% and increasing deployment frequency.
                    </p>
                  </div>

                  {/* Timeline 2 */}
                  <div className="relative space-y-1">
                    <span className="absolute -left-[38px] top-1 h-3.5 w-3.5 rounded-full bg-brand-purple border-4 border-[#070a13] shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
                    <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-widest text-slate-500">
                      <span>Q1 2024</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-brand-purple">Leadership</span>
                    </div>
                    <h4 className="text-xs font-bold text-slate-200">Mentorship Initiative Launch</h4>
                    <p className="text-[10px] text-slate-400 font-normal leading-relaxed">
                      Established internal tech guild for junior developers, improving retention metrics and standardizing code review protocols across 3 teams.
                    </p>
                  </div>

                  {/* Timeline 3 */}
                  <div className="relative space-y-1">
                    <span className="absolute -left-[38px] top-1 h-3.5 w-3.5 rounded-full bg-slate-700 border-4 border-[#070a13]" />
                    <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-widest text-slate-500">
                      <span>Q4 2023</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-500">Optimization</span>
                    </div>
                    <h4 className="text-xs font-bold text-slate-200">Database Query Refactoring</h4>
                    <p className="text-[10px] text-slate-400 font-normal leading-relaxed">
                      Identified and resolved N+1 query bottlenecks, resulting in a 25% reduction in database execution times.
                    </p>
                  </div>

                </div>

              </div>

              {/* AI Insights block */}
              <div className="lg:col-span-4 glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
                
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-white/5 pb-2.5 block">
                  AI Insights
                </span>

                <div className="space-y-4 pt-1">
                  
                  <div className="space-y-1.5">
                    <span className="text-[9px] font-extrabold uppercase tracking-widest text-brand-blue">
                      Market Demand Match
                    </span>
                    <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">
                      Your combination of Distributed Systems and AI tooling aligns with <strong className="text-slate-200">85%</strong> of tier-1 scale-up requisitions this quarter.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[9px] font-extrabold uppercase tracking-widest text-brand-pink">
                      Identified Gap
                    </span>
                    <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">
                      Adding explicit <strong className="text-slate-200">Kubernetes</strong> administration experience would boost your infrastructure score by 12 points.
                    </p>
                  </div>

                </div>

                <div className="pt-2 border-t border-white/5 text-right">
                  <button className="text-[9px] font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple flex items-center gap-1 ml-auto">
                    View Full Report
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 3: CAREER ORBIT */}
        {/* ========================================================================= */}
        {activeSubTab === "orbit" && (
          <div className="space-y-6">
            
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold tracking-widest uppercase px-2.5 py-1 bg-brand-purple/15 text-brand-purple border border-brand-purple/20 rounded">
                    INTELLIGENCE NODE
                  </span>
                  <span className="text-[9px] text-slate-500 font-semibold tracking-wide flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    Pune, India
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white tracking-wide">Career Orbit</h3>
                <p className="text-xs font-semibold text-slate-400">
                  Real-time demand mapping and predictive skill trajectory analysis for deep tech environments.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button className="px-3.5 py-2 bg-slate-900 border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-wider text-slate-300 rounded-lg flex items-center gap-1.5 transition-colors">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Parameters
                </button>
                <button className="px-3.5 py-2 bg-slate-900 border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-wider text-slate-300 rounded-lg flex items-center gap-1.5 transition-colors">
                  <Download className="h-3.5 w-3.5" />
                  Export Report
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              
              {/* Skill demand matrix heatmap */}
              <div className="lg:col-span-8 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96">
                
                <div className="flex justify-between items-center border-b border-white/5 pb-2.5">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Skill Demand Matrix
                    </span>
                    <span className="text-[9px] font-medium text-slate-500 tracking-wide block">
                      Pune Metropolitan Region • Q3 Real-time Data
                    </span>
                  </div>

                  <div className="flex gap-1.5 bg-[#090f1d] p-0.5 rounded-lg border border-white/5">
                    {["AI/ML", "Web3", "Cloud"].map((tab) => (
                      <span key={tab} className={`text-[8px] font-bold uppercase tracking-wider px-2 py-1 rounded ${
                        tab === "Cloud" ? "bg-brand-blue/20 text-brand-blue border border-brand-blue/10" : "text-slate-500"
                      }`}>
                        {tab}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Demand Grid Matrix Heatmap */}
                <div className="flex-1 flex flex-col justify-between pt-6 pb-2 min-h-0">
                  <div className="grid grid-cols-7 gap-2 h-full text-center">
                    
                    {/* Header empty space */}
                    <div />
                    {["React", "Python", "Rust", "AWS", "Docker", "Go"].map((head) => (
                      <div key={head} className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wide flex items-center justify-center">
                        {head}
                      </div>
                    ))}

                    {/* Matrix Rows */}
                    {demandMatrix.map((row) => (
                      <>
                        {/* Row Y-Label */}
                        <div className="text-[10px] font-bold text-slate-400 flex items-center justify-start tracking-wide">
                          {row.industry}
                        </div>

                        {/* Cell blocks (heatmap opacity colored) */}
                        {[row.React, row.Python, row.Rust, row.AWS, row.Docker, row.Go].map((val, idx) => {
                          const bgStyle = val >= 85 
                            ? "bg-brand-indigo text-white font-bold" 
                            : val >= 70 
                              ? "bg-brand-blue/50 text-slate-100" 
                              : val >= 50 
                                ? "bg-brand-blue/25 text-slate-300"
                                : "bg-slate-900 text-slate-500";
                          return (
                            <div
                              key={idx}
                              className={`rounded-lg border border-white/5 flex items-center justify-center text-[9px] font-mono transition-all hover:scale-105 hover:border-brand-purple/30 cursor-pointer ${bgStyle}`}
                              title={`${row.industry} demand: ${val}%`}
                            >
                              {val}%
                            </div>
                          );
                        })}
                      </>
                    ))}

                  </div>
                </div>

              </div>

              {/* Trajectory match dial block */}
              <div className="lg:col-span-4 glass-panel rounded-2xl p-6 border border-white/5 flex flex-col justify-between h-96 bg-gradient-to-br from-[#0c1328] to-[#070a13] text-center items-center">
                
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-2 w-full block text-left">
                  Trajectory Match
                </span>

                <div className="relative h-32 w-32 rounded-full border-4 border-slate-900 flex flex-col items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.1)]">
                  <svg className="absolute inset-0 h-full w-full -rotate-90">
                    <circle
                      cx="64"
                      cy="64"
                      r="58"
                      fill="none"
                      stroke="url(#purple-blue-grad)"
                      strokeWidth="4"
                      strokeDasharray="364"
                      strokeDashoffset="80" // 78% progress
                      className="stroke-[4] rounded-full"
                    />
                    <defs>
                      <linearGradient id="purple-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#a855f7" />
                        <stop offset="100%" stopColor="#3b82f6" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <span className="text-3xl font-mono font-extrabold text-white">78%</span>
                  <span className="text-[8px] font-bold uppercase tracking-widest text-slate-500 mt-1">Alignment</span>
                </div>

                <div className="space-y-3 w-full">
                  <p className="text-[10px] text-slate-400 font-semibold leading-relaxed px-4">
                    Your current tech stack heavily aligns with <strong className="text-slate-200">Backend Distributed Systems</strong> roles in Pune's SaaS sector.
                  </p>
                  
                  <div className="p-3 bg-[#090e19] border border-white/5 rounded-xl text-left text-[9px] font-semibold flex justify-between items-center text-slate-400">
                    <span>Target Goal: <strong className="text-slate-200">Sr. Cloud Engineer</strong></span>
                    <span className="text-brand-purple font-mono font-bold">Est. 8 Months</span>
                  </div>
                </div>

              </div>

            </div>

            {/* Strategic Injections Recommended events */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Strategic Injections
                </span>
                <span className="text-[10px] font-bold text-slate-500 hover:text-brand-blue uppercase tracking-wider flex items-center gap-1 cursor-pointer">
                  Recommended events to bridge your Go and Kubernetes knowledge gap.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Hackathon card */}
                <div className="glass-panel rounded-xl p-5 border border-white/5 hover:border-brand-blue/20 transition-all flex flex-col justify-between h-36 group cursor-pointer">
                  <div className="flex justify-between items-start">
                    <span className="text-[8px] font-bold tracking-widest uppercase px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                      Hackathon
                    </span>
                    <Calendar className="h-4 w-4 text-slate-500" />
                  </div>

                  <div className="space-y-1">
                    <h4 className="font-bold text-slate-200 text-xs tracking-wide group-hover:text-brand-blue transition-colors truncate">
                      KubeCon CloudNative Hack
                    </h4>
                    <p className="text-[9px] text-slate-500 font-medium">
                      Build highly available microservices using Go.
                    </p>
                  </div>

                  <div className="flex justify-between items-center text-[9px] font-semibold pt-1 border-t border-white/5">
                    <span className="text-slate-500">Oct 12-14</span>
                    <span className="text-brand-emerald font-bold">+15% Alignment</span>
                  </div>
                </div>

                {/* Workshop card */}
                <div className="glass-panel rounded-xl p-5 border border-white/5 hover:border-brand-purple/20 transition-all flex flex-col justify-between h-36 group cursor-pointer">
                  <div className="flex justify-between items-start">
                    <span className="text-[8px] font-bold tracking-widest uppercase px-2 py-0.5 rounded bg-brand-purple/10 border border-brand-purple/20 text-brand-purple">
                      Workshop
                    </span>
                    <Calendar className="h-4 w-4 text-slate-500" />
                  </div>

                  <div className="space-y-1">
                    <h4 className="font-bold text-slate-200 text-xs tracking-wide group-hover:text-brand-purple transition-colors truncate">
                      Advanced Go Concurrency
                    </h4>
                    <p className="text-[9px] text-slate-500 font-medium">
                      Intensive 4-hour session on channels, goroutines.
                    </p>
                  </div>

                  <div className="flex justify-between items-center text-[9px] font-semibold pt-1 border-t border-white/5">
                    <span className="text-slate-500">Oct 28</span>
                    <span className="text-brand-emerald font-bold">+8% Alignment</span>
                  </div>
                </div>

                {/* Request specific focus node card */}
                <div className="glass-panel border-dashed border-2 border-slate-800 bg-[#090e19]/30 rounded-xl p-5 flex flex-col items-center justify-center text-center h-36 group hover:border-brand-blue/30 transition-all cursor-pointer">
                  <div className="h-8 w-8 rounded-full bg-slate-900 border border-white/5 flex items-center justify-center text-slate-400 group-hover:text-brand-blue group-hover:border-brand-blue/20 transition-all mb-2.5">
                    <Plus className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-300 tracking-wide group-hover:text-white transition-colors block">
                    Request Specific Focus
                  </span>
                  <p className="text-[9px] text-slate-500 font-medium leading-relaxed max-w-[180px] mt-1">
                    Generate a custom learning node based on specific Pune tech cluster demands.
                  </p>
                </div>

              </div>

            </div>

          </div>
        )}

      </div>
    </PortalLayout>
  );
}
