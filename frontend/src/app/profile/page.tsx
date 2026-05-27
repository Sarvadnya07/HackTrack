"use client";

import PortalLayout from "@/components/PortalLayout";
import Link from "next/link";
import { Mail, Link2, Code2, MapPin, Navigation, ArrowRight, CheckCircle2, Circle, Sparkles, Bot, Brain, Cpu, Briefcase, Target, Bookmark, ArrowUpRight, LayoutGrid, Crosshair, FolderHeart } from "lucide-react";
import { useState, useMemo } from "react";

export default function Profile() {
  // State for Checklist
  const [githubConnected, setGithubConnected] = useState(true);
  const [commuteVerified, setCommuteVerified] = useState(false);

  // State for Technical Stack Badges
  const [activeSkills, setActiveSkills] = useState<string[]>([
    "React",
    "TypeScript",
    "Docker"
  ]);

  // State for Focus Areas Sliders
  const [generativeAI, setGenerativeAI] = useState(85); // Advanced
  const [systemArch, setSystemArch] = useState(60);   // Intermediate
  const [uiuxInt, setUiuxInt] = useState(30);         // Novice

  // Tech stack list
  const techStack = [
    "Python", "TensorFlow", "PyTorch", "React", "TypeScript", "Docker", "AWS", "Kubernetes"
  ];

  // Helper to determine focus area label based on slider percentage
  const getLevelLabel = (val: number) => {
    if (val >= 80) return "Advanced";
    if (val >= 50) return "Intermediate";
    return "Novice";
  };

  // Toggle active skills
  const toggleSkill = (skill: string) => {
    if (activeSkills.includes(skill)) {
      setActiveSkills(activeSkills.filter((s) => s !== skill));
    } else {
      setActiveSkills([...activeSkills, skill]);
    }
  };

  // Dynamic progress score calculation
  const intelligenceScore = useMemo(() => {
    let base = 60;
    if (githubConnected) base += 25;
    if (commuteVerified) base += 15;
    return base;
  }, [githubConnected, commuteVerified]);

  return (
    <PortalLayout>
      <div className="text-slate-300 py-10 font-sans select-none relative">
      
      {/* Background glow elements */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-brand-blue/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/3 right-1/4 translate-x-1/2 translate-y-1/2 w-[400px] h-[400px] rounded-full bg-brand-purple/5 blur-[130px] pointer-events-none" />

      {/* Visual glowing grid layout */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: Main Avatar Profile & Checklist */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Main User Profile Card */}
            <div className="glass-panel rounded-2xl p-8 border border-white/5 text-center space-y-6 relative overflow-hidden bg-gradient-to-b from-[#0c1328] to-[#070a13] shadow-xl">
              
              {/* Glowing circular photo frame */}
              <div className="mx-auto relative h-28 w-28 rounded-full bg-gradient-to-tr from-brand-indigo via-brand-blue to-brand-purple p-[2.5px] shadow-[0_0_20px_rgba(59,130,246,0.25)]">
                <img
                  src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80"
                  alt="Alex Chen Avatar"
                  className="h-full w-full rounded-full object-cover bg-slate-950"
                />
                {/* Green online badge indicator */}
                <span className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full bg-brand-emerald ring-2 ring-[#0a101f]" />
              </div>

              {/* Profile labels */}
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-white">Alex Chen</h2>
                <p className="text-xs font-bold text-brand-blue uppercase tracking-wider">
                  Senior Machine Learning Engineer
                </p>
              </div>

              {/* Contact links inside circular buttons (matching Image 1 dark circular layout!) */}
              <div className="flex justify-center gap-3.5">
                <a
                  href="mailto:alex@node.local"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0a101f] border border-white/20 text-slate-400 hover:text-white hover:border-brand-blue/50 hover:scale-105 transition-all shadow-[0_0_15px_rgba(0,0,0,0.5)]"
                >
                  <Mail className="h-4.5 w-4.5" />
                </a>
                <a
                  href="https://linkedin.com"
                  target="_blank"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0a101f] border border-white/20 text-slate-400 hover:text-white hover:border-brand-blue/50 hover:scale-105 transition-all shadow-[0_0_15px_rgba(0,0,0,0.5)]"
                >
                  <Link2 className="h-4.5 w-4.5" />
                </a>
                <a
                  href="https://github.com"
                  target="_blank"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0a101f] border border-white/20 text-slate-400 hover:text-white hover:border-brand-blue/50 hover:scale-105 transition-all shadow-[0_0_15px_rgba(0,0,0,0.5)]"
                >
                  <Code2 className="h-4.5 w-4.5" />
                </a>
              </div>

            </div>

            {/* Intelligence Profile Score Checklist */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-6 bg-[#090f1d]/50 shadow-xl">
              
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Intelligence Profile
                </span>
                <span className="text-xs font-extrabold text-brand-blue tracking-wide bg-brand-blue/10 px-2.5 py-0.5 rounded border border-brand-blue/20">
                  {intelligenceScore}%
                </span>
              </div>

              {/* Score progress bar */}
              <div className="h-2 w-full bg-slate-900 border border-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand-indigo to-brand-blue rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(59,130,246,0.4)]"
                  style={{ width: `${intelligenceScore}%` }}
                />
              </div>

              <p className="text-xs font-medium text-slate-400 tracking-wide leading-relaxed">
                Complete your profile to unlock precision matching algorithms for local opportunities.
              </p>

              {/* Checklist */}
              <div className="space-y-3 pt-2 border-t border-white/5">
                
                <button
                  onClick={() => setGithubConnected(!githubConnected)}
                  className="flex items-center gap-3 w-full text-left group text-xs text-slate-400 hover:text-slate-200 transition-colors"
                >
                  {githubConnected ? (
                    <CheckCircle2 className="h-4.5 w-4.5 text-brand-blue fill-brand-blue/15" />
                  ) : (
                    <Circle className="h-4.5 w-4.5 text-slate-600 group-hover:text-slate-400" />
                  )}
                  <span className={`font-semibold ${githubConnected ? "text-slate-400" : "text-slate-500"}`}>
                    Connect GitHub Account
                  </span>
                </button>

                <button
                  onClick={() => setCommuteVerified(!commuteVerified)}
                  className="flex items-center gap-3 w-full text-left group text-xs text-slate-400 hover:text-slate-200 transition-colors"
                >
                  {commuteVerified ? (
                    <CheckCircle2 className="h-4.5 w-4.5 text-brand-blue fill-brand-blue/15" />
                  ) : (
                    <Circle className="h-4.5 w-4.5 text-slate-600 group-hover:text-slate-400" />
                  )}
                  <span className={`font-semibold ${commuteVerified ? "text-slate-400" : "text-slate-500"}`}>
                    Verify Commute Range
                  </span>
                </button>

              </div>

            </div>

            {/* Advanced Career Tools Progressive Disclosure */}
            <div className="rounded-2xl p-6 border border-white/5 bg-[#090f1d] space-y-4 shadow-xl">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 block">
                Advanced Career Suite
              </span>
              <div className="grid grid-cols-1 gap-2">
                <Link 
                  href="/coach"
                  className="flex items-center justify-between p-3 bg-white/5 hover:bg-brand-indigo/10 border border-white/5 hover:border-brand-indigo/20 rounded-xl transition-all group text-xs text-slate-300 font-semibold"
                >
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-brand-purple" />
                    <span>AI Career Coach</span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-white transition-all group-hover:translate-x-0.5" />
                </Link>

                <Link 
                  href="/career"
                  className="flex items-center justify-between p-3 bg-white/5 hover:bg-brand-indigo/10 border border-white/5 hover:border-brand-indigo/20 rounded-xl transition-all group text-xs text-slate-300 font-semibold"
                >
                  <div className="flex items-center gap-2">
                    <Brain className="h-4 w-4 text-brand-blue" />
                    <span>Career Pathfinder AI</span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-white transition-all group-hover:translate-x-0.5" />
                </Link>

                <Link 
                  href="/intelligence"
                  className="flex items-center justify-between p-3 bg-white/5 hover:bg-brand-indigo/10 border border-white/5 hover:border-brand-indigo/20 rounded-xl transition-all group text-xs text-slate-300 font-semibold"
                >
                  <div className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-emerald-400" />
                    <span>Skill & Resume Intelligence</span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-white transition-all group-hover:translate-x-0.5" />
                </Link>

                <Link 
                  href="/internships"
                  className="flex items-center justify-between p-3 bg-white/5 hover:bg-brand-indigo/10 border border-white/5 hover:border-brand-indigo/20 rounded-xl transition-all group text-xs text-slate-300 font-semibold"
                >
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-rose-400" />
                    <span>Internship Portal</span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-white transition-all group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: Interactive Skills, Focus, Logistics, Opportunities */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Technical Stack Badges Grid */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4 bg-[#090f1d]/50 shadow-xl">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-2.5 flex items-center gap-2">
                <LayoutGrid className="h-4 w-4 text-brand-blue" />
                Technical Stack
              </span>

              <div className="flex flex-wrap gap-2.5 pt-1.5">
                {techStack.map((tech) => {
                  const isActive = activeSkills.includes(tech);
                  return (
                    <button
                      key={tech}
                      onClick={() => toggleSkill(tech)}
                      className={`text-xs font-mono px-3.5 py-1.5 rounded-lg border transition-all duration-300 ${
                        isActive
                          ? "bg-[#0f172a] border-[#334155] text-white font-bold shadow-md scale-105"
                          : "bg-[#e2e8f0] border-transparent text-[#64748b] hover:bg-[#cbd5e1] hover:text-[#334155]"
                      }`}
                    >
                      {tech}
                    </button>
                  );
                })}
              </div>
              
              <p className="text-[10px] text-slate-500 font-medium tracking-wide">
                * Click stack badges to toggle your capabilities and re-calculate matched opportunities.
              </p>
            </div>

            {/* Focus Areas Interactive Sliders */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-6 bg-[#090f1d]/50 shadow-xl">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-2.5 flex items-center gap-2">
                <Crosshair className="h-4 w-4 text-brand-purple" />
                Focus Areas
              </span>

              <div className="space-y-6">
                
                {/* Slide 1 */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-300">Generative AI</span>
                    <span className="text-brand-purple uppercase tracking-wider">{getLevelLabel(generativeAI)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={generativeAI}
                    onChange={(e) => setGenerativeAI(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-900 border border-white/5 rounded-lg appearance-none cursor-pointer accent-brand-purple"
                  />
                </div>

                {/* Slide 2 */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-300">System Architecture</span>
                    <span className="text-brand-blue uppercase tracking-wider">{getLevelLabel(systemArch)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={systemArch}
                    onChange={(e) => setSystemArch(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-900 border border-white/5 rounded-lg appearance-none cursor-pointer accent-brand-blue"
                  />
                </div>

                {/* Slide 3 */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-300">UI/UX Integration</span>
                    <span className="text-slate-400 uppercase tracking-wider">{getLevelLabel(uiuxInt)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={uiuxInt}
                    onChange={(e) => setUiuxInt(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-900 border border-white/5 rounded-lg appearance-none cursor-pointer accent-slate-600"
                  />
                </div>

              </div>

            </div>

            {/* Logistics Parameters Block */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4 bg-[#090f1d]/50 shadow-xl">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-2.5 flex items-center gap-2">
                <Navigation className="h-4 w-4 text-slate-500" />
                Logistics
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                <div className="p-4 bg-[#090e19] border border-white/5 rounded-xl flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-brand-blue flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 block">
                      Primary Zones
                    </span>
                    <p className="text-xs font-semibold text-slate-200 tracking-wide">
                      Hinjewadi, Baner, Wakad
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-[#090e19] border border-white/5 rounded-xl flex items-start gap-3">
                  <Navigation className="h-5 w-5 text-brand-purple flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 block">
                      Max Commute
                    </span>
                    <p className="text-xs font-semibold text-slate-200 tracking-wide">
                      45 Minutes / 15 km
                    </p>
                  </div>
                </div>

              </div>

            </div>

            {/* Tracked Opportunities */}
            <div className="space-y-4">
              
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <FolderHeart className="h-4 w-4 text-slate-400" />
                  Tracked Opportunities
                </span>
                <Link
                  href="/discover"
                  className="text-xs font-semibold text-brand-blue hover:text-brand-purple transition-colors uppercase tracking-wider"
                >
                  View All
                </Link>
              </div>

              {/* Opportunities Grid: Dark navy styled cards as in Image 1! */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Opp 1 */}
                <div className="bg-[#090f1d] rounded-xl p-5 border border-white/5 hover:border-brand-blue/20 transition-all flex flex-col justify-between h-32 relative group shadow-lg">
                  <div className="flex justify-between items-start">
                    <span className="text-[9px] font-bold tracking-widest uppercase px-2 py-0.5 rounded bg-red-950/40 border border-red-500/20 text-red-400 animate-pulse-slow">
                      URGENT
                    </span>
                    <Link href="/events/quantum-fintech-nexus" className="text-slate-500 group-hover:text-brand-blue transition-colors">
                      <ArrowUpRight className="h-4.5 w-4.5" />
                    </Link>
                  </div>
                  
                  <div className="space-y-1 mt-auto">
                    <h4 className="font-semibold text-white text-xs tracking-wide group-hover:text-brand-blue transition-colors truncate">
                      FinTech Global Hackathon
                    </h4>
                    <p className="text-[10px] text-slate-500 font-medium tracking-wide">
                      Baner Tech Park • Dec 12-14
                    </p>
                  </div>
                </div>

                {/* Opp 2 */}
                <div className="bg-[#090f1d] rounded-xl p-5 border border-white/5 hover:border-brand-purple/20 transition-all flex flex-col justify-between h-32 relative group shadow-lg">
                  <div className="flex justify-between items-start">
                    <span className="text-[9px] font-bold tracking-widest uppercase px-2 py-0.5 rounded bg-brand-blue/20 border border-brand-blue/30 text-brand-blue">
                      MATCHED
                    </span>
                    <Link href="/events/quantum-fintech-nexus" className="text-slate-500 group-hover:text-brand-blue transition-colors">
                      <ArrowUpRight className="h-4.5 w-4.5" />
                    </Link>
                  </div>

                  <div className="space-y-1 mt-auto">
                    <h4 className="font-semibold text-white text-xs tracking-wide group-hover:text-brand-blue transition-colors truncate">
                      AI Innovation Summit
                    </h4>
                    <p className="text-[10px] text-slate-500 font-medium tracking-wide">
                      Hinjewadi Phase 2 • Jan 05
                    </p>
                  </div>
                </div>

              </div>

            </div>

          </div>

        </div>

      </div>

    </div>
    </PortalLayout>
  );
}
