"use client";

import { useState, useMemo } from "react";
import { Search, SlidersHorizontal, RotateCw } from "lucide-react";
import { useEvents } from "@/hooks/useDiscover";
import { EventCard } from "@/components/discover/EventCard";
import { FilterSidebar } from "@/components/discover/FilterSidebar";

export default function Discover() {
  const { data: initialEvents = [], isLoading } = useEvents();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAreas, setSelectedAreas] = useState<string[]>(["Hinjewadi"]);
  const [sortBy, setSortBy] = useState<"trending" | "deadline" | "recommended">("trending");

  const toggleArea = (area: string) => {
    setSelectedAreas(prev => 
      prev.includes(area) ? prev.filter(a => a !== area) : [...prev, area]
    );
  };

  const clearAllFilters = () => {
    setSelectedAreas([]);
    setSearchQuery("");
  };

  const filteredEvents = useMemo(() => {
    return initialEvents.filter((event: any) => {
      const matchesSearch =
        event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.organizer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.tags.some((tag: string) => tag.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesArea = selectedAreas.length === 0 || selectedAreas.includes(event.area);
      return matchesSearch && matchesArea;
    });
  }, [searchQuery, selectedAreas, initialEvents]);

  if (isLoading) return <div className="text-white p-8">Loading events...</div>;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        <div className="lg:col-span-1">
          <FilterSidebar 
            selectedAreas={selectedAreas} 
            toggleArea={toggleArea} 
            clearAllFilters={clearAllFilters} 
          />
        </div>

        <div className="lg:col-span-3 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-lg">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search hackathons, workshops, conferences..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/30 focus:ring-1 focus:ring-brand-blue/15 text-sm font-medium tracking-wide transition-all"
              />
            </div>
            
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredEvents.map((event: any) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}
