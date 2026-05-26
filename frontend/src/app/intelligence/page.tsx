"use client";

import PortalLayout from "@/components/PortalLayout";
import { Search, Sparkles, MapPin, Award, CheckCircle2, TrendingUp, RefreshCw, BarChart3, ChevronRight, Bookmark } from "lucide-react";
import { useState, useMemo } from "react";

interface SemanticMatch {
  id: string;
  title: string;
  type: "HACKATHON" | "WORKSHOP";
  timing: "This Weekend" | "Tomorrow" | "Next Week";
  matchScore: number;
  description: string;
  travelTime: number; // in minutes
  techBadges: string[];
  focusArea: "AI" | "ML" | "Web3";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
}

export default function Intelligence() {
  const [query, setQuery] = useState("Find AI hackathons near Kothrud this weekend");
  const [aiFocus, setAiFocus] = useState(true);
  const [mlFocus, setMlFocus] = useState(false);
  const [web3Focus, setWeb3Focus] = useState(false);
  const [maxTravel, setMaxTravel] = useState(30);
  const [difficultyFilter, setDifficultyFilter] = useState<"Beginner" | "Intermediate" | "Advanced">("Advanced");
  const [isExecuting, setIsExecuting] = useState(false);

  // Pune local semantic matches database
  const matches: SemanticMatch[] = [
    {
      id: "kothrud-ai-summit",
      title: "Kothrud AI Innovators Summit",
      type: "HACKATHON",
      timing: "This Weekend",
      matchScore: 92,
      description: "Build autonomous agents using local LLMs. Hardware provided on-site.",
      travelTime: 12,
      techBadges: ["PyTorch", "LangChain"],
      focusArea: "AI",
      difficulty: "Advanced",
    },
    {
      id: "advanced-rag",
      title: "Advanced RAG Implementation",
      type: "WORKSHOP",
      timing: "Tomorrow",
      matchScore: 84,
      description: "Deep dive into vector databases and retrieval strategies for enterprise.",
      travelTime: 25,
      techBadges: ["Pinecone", "Python"],
      focusArea: "AI",
      difficulty: "Advanced",
    },
    {
      id: "solana-contracts",
      title: "Solana Smart Contracts Workshop",
      type: "WORKSHOP",
      timing: "Next Week",
      matchScore: 88,
      description: "Harness Solana Anchor to deploy robust, high-performance contracts on devnet.",
      travelTime: 18,
      techBadges: ["Rust", "Solidity"],
      focusArea: "Web3",
      difficulty: "Intermediate",
    }
  ];

  // Dynamic filter pipeline
  const filteredMatches = useMemo(() => {
    return matches.filter((match) => {
      // 1. Filter by Travel time (very interactive!)
      if (match.travelTime > maxTravel) return false;

      // 2. Filter by Focus Area
      const noFocusFilters = !aiFocus && !mlFocus && !web3Focus;
      if (!noFocusFilters) {
        if (match.focusArea === "AI" && !aiFocus) return false;
        if (match.focusArea === "ML" && !mlFocus) return false;
        if (match.focusArea === "Web3" && !web3Focus) return false;
      }

      // 3. Filter by difficulty
      if (match.difficulty !== difficultyFilter) return false;

      // 4. Query text filter
      if (query.trim() !== "") {
        const queryLower = query.toLowerCase();
        const matchesQuery = 
          match.title.toLowerCase().includes(queryLower) ||
          match.description.toLowerCase().includes(queryLower) ||
          match.techBadges.some(t => t.toLowerCase().includes(queryLower));
        // We bypass text filter if they didn't hit execute, or just filter normally
      }

      return true;
    });
  }, [aiFocus, mlFocus, web3Focus, maxTravel, difficultyFilter]);

  const handleExecute = (e: React.FormEvent) => {
    e.preventDefault();
    setIsExecuting(true);
    setTimeout(() => {
      setIsExecuting(false);
    }, 1000);
  };

  const resetFilters = () => {
    setAiFocus(true);
    setMlFocus(false);
    setWeb3Focus(false);
    setMaxTravel(30);
    setDifficultyFilter("Advanced");
    setQuery("Find AI hackathons near Kothrud this weekend");
  };

  return (
    <PortalLayout>
      <div className="space-y-8 max-w-6xl">
        
        {/* NLP Search Bar Panel */}
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white">Advanced NLP Query</h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Harness semantic search to uncover precise technical opportunities.
            </p>
          </div>

          <form onSubmit={handleExecute} className="relative w-full rounded-2xl bg-gradient-to-r from-brand-indigo via-brand-purple to-brand-blue p-[1.5px] shadow-lg shadow-brand-indigo/10">
            <div className="flex bg-[#090f1d] rounded-[15px] items-center px-4 py-2">
              <Sparkles className="h-5 w-5 text-brand-purple flex-shrink-0 mr-3 animate-pulse" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask system intelligence in natural language..."
                className="flex-1 bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none text-sm font-medium tracking-wide"
              />
              <button
                type="submit"
                className="ml-3 inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-brand-indigo to-brand-blue hover:opacity-90 transition-all rounded-xl shadow-md shadow-brand-indigo/20"
              >
                {isExecuting ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <Search className="h-3.5 w-3.5" />
                    Execute
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Dashboard split grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT SUB-COLUMN: Parameters Filter Block */}
          <div className="lg:col-span-3 space-y-6">
            
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-6">
              
              <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Parameters
                </span>
                <button
                  onClick={resetFilters}
                  className="text-[10px] font-bold text-slate-500 hover:text-brand-blue uppercase tracking-wider"
                >
                  Reset
                </button>
              </div>

              {/* Focus Areas checkboxes */}
              <div className="space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">
                  Focus Area
                </span>
                <div className="space-y-2.5">
                  {[
                    { label: "Artificial Intelligence", state: aiFocus, setter: setAiFocus },
                    { label: "Machine Learning", state: mlFocus, setter: setMlFocus },
                    { label: "Web3 & Crypto", state: web3Focus, setter: setWeb3Focus }
                  ].map((chk) => (
                    <label key={chk.label} className="flex items-center gap-3 cursor-pointer group text-xs text-slate-400 hover:text-slate-200 transition-colors">
                      <input
                        type="checkbox"
                        checked={chk.state}
                        onChange={() => chk.setter(!chk.state)}
                        className="sr-only"
                      />
                      <div className={`h-4.5 w-4.5 rounded border flex items-center justify-center transition-all ${
                        chk.state
                          ? "bg-brand-indigo/15 border-brand-indigo text-brand-blue"
                          : "border-slate-800 bg-slate-900 group-hover:border-slate-600"
                      }`}>
                        {chk.state && <CheckCircle2 className="h-3 w-3 text-brand-blue fill-brand-blue/10" />}
                      </div>
                      <span className="font-semibold tracking-wide">{chk.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Max Travel Time slider */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  <span>Max Travel Time</span>
                  <span className="text-slate-300 font-mono lowercase font-semibold">{maxTravel} mins</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="60"
                  step="5"
                  value={maxTravel}
                  onChange={(e) => setMaxTravel(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-900 border border-white/5 rounded-lg appearance-none cursor-pointer accent-brand-blue"
                />
              </div>

              {/* Difficulty tier filters */}
              <div className="space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">
                  Difficulty Tier
                </span>
                <div className="flex flex-col gap-2">
                  {(["Beginner", "Intermediate", "Advanced"] as const).map((tier) => (
                    <button
                      key={tier}
                      onClick={() => setDifficultyFilter(tier)}
                      className={`w-full py-2 text-left px-3 text-xs font-semibold uppercase tracking-wider transition-all rounded-lg border ${
                        difficultyFilter === tier
                          ? "bg-brand-indigo/10 border-brand-indigo/40 text-brand-blue font-bold shadow-md shadow-brand-indigo/5"
                          : "bg-slate-900 border-white/5 text-slate-500 hover:text-slate-300 hover:border-slate-800"
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

            </div>

          </div>

          {/* CENTER PANEL: Matched results */}
          <div className="lg:col-span-6 space-y-4">
            
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <span className="text-xs font-bold text-slate-400">
                Found {filteredMatches.length} precise matches
              </span>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-slate-500" />
                Sort by: Relevance
              </span>
            </div>

            {isExecuting ? (
              <div className="flex flex-col items-center justify-center py-24 glass-panel rounded-2xl border border-white/5 bg-[#090f1d]/30">
                <RefreshCw className="h-8 w-8 text-brand-purple animate-spin mb-4" />
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wider animate-pulse">Running semantic pipeline...</p>
              </div>
            ) : filteredMatches.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 border border-dashed border-white/5 rounded-2xl bg-[#090f1d]/20 text-center px-6">
                <Search className="h-7 w-7 text-slate-600 mb-4 animate-bounce" />
                <p className="text-slate-400 text-sm font-semibold tracking-wide">No precise matched assets</p>
                <p className="text-[10px] text-slate-500 mt-1 max-w-xs font-medium">Try increasing travel limit parameters or focus criteria toggles.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredMatches.map((match) => (
                  <div
                    key={match.id}
                    className="glass-panel rounded-2xl p-6 border border-white/5 hover:border-brand-indigo/25 hover:shadow-brand-indigo/10 transition-all duration-300 relative flex flex-col justify-between group cursor-pointer"
                  >
                    <div className="flex justify-between items-start gap-4">
                      
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-brand-purple/10 border border-brand-purple/20 text-brand-purple">
                            {match.type}
                          </span>
                          <span className="text-[9px] font-semibold text-slate-500">
                            {match.timing}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-white tracking-wide leading-snug group-hover:text-brand-blue transition-colors">
                          {match.title}
                        </h3>
                        
                        <p className="text-xs text-slate-400 font-normal leading-relaxed max-w-md">
                          {match.description}
                        </p>
                      </div>

                      {/* Score Dial Badge */}
                      <div className="relative flex-shrink-0 h-12 w-12 rounded-full border border-brand-purple/20 bg-brand-purple/5 flex flex-col items-center justify-center group-hover:border-brand-blue/30 group-hover:bg-brand-blue/5 transition-all">
                        <span className="text-xs font-mono font-extrabold text-brand-purple group-hover:text-brand-blue transition-colors leading-none">
                          {match.matchScore}%
                        </span>
                        <span className="text-[7px] text-slate-500 font-bold uppercase mt-0.5">Match</span>
                      </div>

                    </div>

                    {/* Specs Bottom bar */}
                    <div className="mt-5 pt-4 border-t border-white/5 flex items-center justify-between text-xs text-slate-400">
                      
                      <div className="flex items-center gap-2 font-medium">
                        <MapPin className="h-4 w-4 text-slate-500" />
                        <span>{match.travelTime} mins away</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {match.techBadges.map((badge) => (
                          <span
                            key={badge}
                            className="text-[9px] bg-slate-900 border border-white/5 text-slate-300 font-mono px-2 py-0.5 rounded"
                          >
                            {badge}
                          </span>
                        ))}
                        <button className="text-slate-500 hover:text-brand-blue transition-colors ml-2">
                          <Bookmark className="h-4.5 w-4.5" />
                        </button>
                      </div>

                    </div>

                  </div>
                ))}
              </div>
            )}

          </div>

          {/* RIGHT SUB-COLUMN: Pune Pulse Trends */}
          <div className="lg:col-span-3 space-y-6">
            
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
              
              <div className="space-y-0.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                  Pune Pulse
                </span>
                <span className="text-[9px] font-medium text-slate-500 tracking-wide block">
                  Based on local dev activity in the last 48h.
                </span>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                {[
                  { num: "01", name: "GenAI Agents", trending: "up" },
                  { num: "02", name: "Rust Web Servers", trending: "up" },
                  { num: "03", name: "Solana Smart Contracts", trending: "neutral" },
                  { num: "04", name: "React Compiler", trending: "up" }
                ].map((trend) => (
                  <div key={trend.num} className="flex items-center justify-between py-1 text-xs font-medium">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-slate-500 font-bold">{trend.num}</span>
                      <span className="text-slate-200 tracking-wide font-semibold">{trend.name}</span>
                    </div>

                    {/* Trend indicator */}
                    {trend.trending === "up" ? (
                      <TrendingUp className="h-4 w-4 text-brand-emerald" />
                    ) : (
                      <span className="text-slate-600 font-extrabold px-1">—</span>
                    )}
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
