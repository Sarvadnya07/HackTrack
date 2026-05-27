"use client";

import PortalLayout from "@/components/PortalLayout";
import Link from "next/link";
import { Search, SlidersHorizontal, MapPin, Calendar, Award, BarChart, Bookmark, RotateCw, ChevronDown, Check, Radio } from "lucide-react";
import { useState, useMemo, useEffect } from "react";

interface Event {
  id: string;
  title: string;
  organizer: string;
  tags: string[];
  matchPercentage?: number;
  location: string;
  area: "Hinjewadi" | "Kothrud" | "Baner" | "Viman Nagar";
  date: string;
  prizePool: string;
  difficulty: "Beginner Friendly" | "Intermediate" | "Advanced";
  featured?: boolean;
}

export default function Discover() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAreas, setSelectedAreas] = useState<string[]>(["Hinjewadi"]); // Checked by default as per screenshot
  const [sortBy, setSortBy] = useState<"trending" | "deadline" | "recommended">("trending");
  
  // Real-time scrolling scraper feed state (Contextual Phase 5 Stream placement)
  const [liveActivities, setLiveActivities] = useState([
    { id: "1", text: "Snehal Patil registered for Pune AI Buildathon 2026", time: "Just now" },
    { id: "2", text: "Rohan Joshi bookmarked Solana Hyperdrive", time: "2 mins ago" },
    { id: "3", text: "Amit Ranade joined PICT Tech Nexus team", time: "5 mins ago" }
  ]);

  const MOCK_USERS = ["Vikram Kulkarni", "Neha Shinde", "Pratik Patwardhan", "Samiksha Deshmukh", "David Chen"];
  const MOCK_ACTIONS = ["registered for", "bookmarked", "joined team for", "submitted milestone on"];
  const MOCK_TARGETS = ["Decentralize Pune", "Pune Cloud Summit 2024", "UI/UX Jam 2024", "SPPU Digital Hackathon"];

  useEffect(() => {
    const interval = setInterval(() => {
      const newUser = MOCK_USERS[Math.floor(Math.random() * MOCK_USERS.length)];
      const newAction = MOCK_ACTIONS[Math.floor(Math.random() * MOCK_ACTIONS.length)];
      const newTarget = MOCK_TARGETS[Math.floor(Math.random() * MOCK_TARGETS.length)];
      const newItem = {
        id: Date.now().toString(),
        text: `${newUser} ${newAction} ${newTarget}`,
        time: "Just now"
      };
      setLiveActivities((prev) => [newItem, ...prev.slice(0, 2)]);
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  // Sample static database for high fidelity simulation
  const initialEvents: Event[] = [
    {
      id: "quantum-fintech-nexus",
      title: "Pune Global AI Hackathon 2024",
      organizer: "TechHub Pune • Main Event",
      tags: ["AI/ML", "FinTech"],
      matchPercentage: 98,
      location: "Hinjewadi IT Park",
      area: "Hinjewadi",
      date: "Oct 15 - 17, 2024",
      prizePool: "$15,000 USD",
      difficulty: "Advanced",
      featured: true,
    },
    {
      id: "decentralize-pune",
      title: "Decentralize Pune",
      organizer: "Block Chain Co.",
      tags: ["Web3"],
      location: "Baner Tech Center",
      area: "Baner",
      date: "Oct 22, 2024",
      prizePool: "$2,500",
      difficulty: "Intermediate",
    },
    {
      id: "uiux-jam-2024",
      title: "UI/UX Jam 2024",
      organizer: "Creative Pune",
      tags: ["Design", "Frontend"],
      location: "Kothrud Creative Space",
      area: "Kothrud",
      date: "Nov 05, 2024",
      prizePool: "$1,000",
      difficulty: "Beginner Friendly",
    },
    {
      id: "pune-cloud-summit",
      title: "Pune Cloud Summit 2024",
      organizer: "Cloud Builders Pune",
      tags: ["DevOps", "AWS"],
      matchPercentage: 92,
      location: "Viman Nagar Tech Hub",
      area: "Viman Nagar",
      date: "Nov 12, 2024",
      prizePool: "$5,000",
      difficulty: "Intermediate",
    }
  ];

  // Areas list
  const areas = ["Hinjewadi", "Kothrud", "Baner", "Viman Nagar"];

  // Toggle area selection
  const toggleArea = (area: string) => {
    if (selectedAreas.includes(area)) {
      setSelectedAreas(selectedAreas.filter((a) => a !== area));
    } else {
      setSelectedAreas([...selectedAreas, area]);
    }
  };

  // Clear all filters
  const clearAllFilters = () => {
    setSelectedAreas([]);
    setSearchQuery("");
  };

  // Memoized filtered events
  const filteredEvents = useMemo(() => {
    return initialEvents.filter((event) => {
      // Filter by search
      const matchesSearch =
        event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.organizer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));

      // Filter by area
      const matchesArea = selectedAreas.length === 0 || selectedAreas.includes(event.area);

      return matchesSearch && matchesArea;
    });
  }, [searchQuery, selectedAreas]);

  return (
    <PortalLayout>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      
      {/* Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* LEFT SIDEBAR: Filters */}
        <div className="lg:col-span-1 space-y-6">
          <div className="flex items-center justify-between border-b border-white/5 pb-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-slate-200 tracking-wide flex items-center gap-2">
                <SlidersHorizontal className="h-4.5 w-4.5 text-brand-blue" />
                Filters
              </h2>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block pl-6">
                Pune District
              </span>
            </div>
            <button
              onClick={clearAllFilters}
              className="text-xs font-semibold text-brand-blue hover:text-brand-purple transition-colors uppercase tracking-wider"
            >
              Clear All
            </button>
          </div>

          {/* Area Filters panel */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Area Filters (Pune)
              </span>
              <ChevronDown className="h-4 w-4 text-slate-500" />
            </div>

            <div className="space-y-2.5">
              {areas.map((area) => {
                const isChecked = selectedAreas.includes(area);
                return (
                  <label
                    key={area}
                    className="flex items-center gap-3 cursor-pointer group text-sm text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <div className="relative flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleArea(area)}
                        className="sr-only"
                      />
                      <div className={`h-4.5 w-4.5 rounded border transition-all duration-200 flex items-center justify-center ${
                        isChecked 
                          ? "bg-brand-indigo/20 border-brand-indigo text-brand-blue" 
                          : "border-white/10 bg-transparent group-hover:border-white/20"
                      }`}>
                        {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                      </div>
                    </div>
                    <span className="font-medium tracking-wide">{area}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Collapsible Placeholder sections for mockup fidelity */}
          {["Event Tags", "Event Types", "Difficulty", "Prize Range"].map((label) => (
            <div key={label} className="border-t border-white/5 pt-4">
              <div className="flex items-center justify-between cursor-pointer text-slate-500 hover:text-slate-400">
                <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
                <ChevronDown className="h-4 w-4" />
              </div>
            </div>
          ))}

          {/* Real-time Scraper Stream Widget (Contextual Stream module) */}
          <div className="border-t border-white/5 pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-brand-purple animate-pulse" />
                Live Scraper Stream
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-brand-emerald shadow-[0_0_6px_rgba(16,185,129,0.8)] animate-pulse" />
            </div>

            <div className="space-y-3">
              {liveActivities.map((act) => (
                <div key={act.id} className="p-2.5 bg-[#090f1d]/50 border border-white/5 rounded-xl text-[10px] leading-relaxed text-slate-400 font-semibold space-y-1 hover:border-slate-800 transition-colors">
                  <p className="text-slate-300 font-medium">{act.text}</p>
                  <span className="text-slate-500 font-bold block text-[8px] uppercase tracking-wider">{act.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* MAIN PANEL: Search & Grid */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Search bar & Sorting */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            
             {/* Search Input */}
             <div className="relative flex-1 max-w-lg">
               <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
               <input
                 type="text"
                 placeholder="Search hackathons, workshops, conferences..."
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
                 className="w-full pl-10 pr-10 py-2.5 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/30 focus:ring-1 focus:ring-brand-blue/15 text-sm font-medium tracking-wide transition-all"
               />
               <button className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-500 hover:text-slate-300 transition-colors">
                 <SlidersHorizontal className="h-4 w-4" />
               </button>
             </div>

            {/* Sort options */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 tracking-wider uppercase mr-1">Sort by:</span>
              <div className="flex bg-[#090f1d] p-0.5 rounded-lg border border-white/5">
                {(["trending", "deadline", "recommended"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setSortBy(tab)}
                    className={`text-[10px] uppercase font-bold tracking-wider px-3 py-1.5 rounded-md transition-all ${
                      sortBy === tab
                        ? "bg-brand-indigo/15 text-brand-blue border border-brand-indigo/10 shadow-sm"
                        : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {tab === "deadline" ? "Deadline Soon" : tab}
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Dynamic Grid Results */}
          {filteredEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 border border-dashed border-white/5 rounded-2xl bg-[#090f1d]/30">
              <RotateCw className="h-8 w-8 text-slate-600 animate-spin mb-4" />
              <p className="text-slate-400 text-sm font-medium">No opportunities match your current filters</p>
              <button
                onClick={clearAllFilters}
                className="mt-3 text-xs font-bold uppercase tracking-wider text-brand-blue hover:underline"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredEvents.map((event) => {
                const isFeatured = event.featured;
                return (
                  <div
                    key={event.id}
                    className={`glass-panel rounded-2xl p-6 relative flex flex-col justify-between transition-all duration-300 hover:scale-[1.01] hover:border-brand-indigo/25 hover:shadow-brand-indigo/10 border ${
                      isFeatured 
                        ? "md:col-span-2 border-brand-blue/20 bg-gradient-to-br from-[#0c1328] via-[#0d1324] to-[#070a13]" 
                        : "border-white/5"
                    }`}
                  >
                    
                    {/* Header tags and indicators */}
                    <div className="flex items-start justify-between">
                      <div className="flex flex-wrap gap-2">
                        {event.tags.map((tag) => (
                          <span
                            key={tag}
                            className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded ${
                              tag === "AI/ML" || tag === "FinTech"
                                ? "bg-brand-purple/10 border border-brand-purple/20 text-brand-purple"
                                : "bg-brand-blue/10 border border-brand-blue/20 text-brand-blue"
                            }`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        {event.matchPercentage && (
                          <span className="text-[10px] font-semibold text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-2 py-0.5 rounded shadow-[0_0_8px_rgba(16,185,129,0.15)] animate-pulse-slow">
                            {event.matchPercentage}% Match
                          </span>
                        )}
                        <button className="text-slate-500 hover:text-brand-blue transition-colors">
                          <Bookmark className="h-4.5 w-4.5" />
                        </button>
                      </div>
                    </div>

                    {/* Title and Organizer */}
                    <div className="mt-4">
                      <h3 className={`font-bold tracking-tight text-white leading-snug ${
                        isFeatured ? "text-xl sm:text-2xl" : "text-base"
                      }`}>
                        {event.title}
                      </h3>
                      <p className="text-slate-400 text-xs mt-1.5 font-medium tracking-wide">
                        Organized by {event.organizer}
                      </p>
                    </div>

                    {/* Details Panel */}
                    <div className={`grid grid-cols-2 gap-y-4 gap-x-2 mt-6 pt-4 border-t border-white/5 text-xs text-slate-400 ${
                      isFeatured ? "sm:grid-cols-4" : ""
                    }`}>
                      <div className="flex items-center gap-2 font-medium">
                        <MapPin className="h-4 w-4 text-slate-500 flex-shrink-0" />
                        <span className="truncate">{event.location}</span>
                      </div>
                      <div className="flex items-center gap-2 font-medium">
                        <Calendar className="h-4 w-4 text-slate-500 flex-shrink-0" />
                        <span>{event.date}</span>
                      </div>
                      <div className="flex items-center gap-2 font-medium">
                        <Award className="h-4 w-4 text-slate-500 flex-shrink-0" />
                        <span className="text-brand-emerald font-semibold">{event.prizePool}</span>
                      </div>
                      <div className="flex items-center gap-2 font-medium">
                        <BarChart className="h-4 w-4 text-slate-500 flex-shrink-0" />
                        <span className={`uppercase text-[10px] font-bold tracking-wider ${
                          event.difficulty === "Advanced" ? "text-rose-500" : event.difficulty === "Intermediate" ? "text-emerald-400" : "text-slate-400"
                        }`}>{event.difficulty}</span>
                      </div>
                    </div>

                    {/* CTA Button */}
                    <div className="mt-6">
                      <Link
                        href={`/events/${event.id}`}
                        className="w-full py-2.5 bg-slate-950/60 border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-widest text-slate-300 hover:text-white rounded-xl transition-all flex items-center justify-center gap-1.5"
                      >
                        View Details
                        <span>→</span>
                      </Link>
                    </div>

                  </div>
                );
              })}
            </div>
          )}

          {/* Load More Button */}
          {filteredEvents.length > 0 && (
            <div className="pt-8 flex justify-center">
              <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#090f1d] border border-white/5 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-white hover:border-white/10 transition-all rounded-xl">
                <RotateCw className="h-3.5 w-3.5" />
                Load More Opportunities
              </button>
            </div>
          )}

        </div>

      </div>

    </div>
    </PortalLayout>
  );
}
