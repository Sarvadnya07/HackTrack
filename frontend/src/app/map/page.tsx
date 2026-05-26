"use client";

import PortalLayout from "@/components/PortalLayout";
import { Search, MapPin, SlidersHorizontal, Plus, ChevronDown, Check, Compass, Users, Sparkles, Map } from "lucide-react";
import { useState, useMemo } from "react";

interface NetworkEvent {
  title: string;
  category: "Hackathon" | "Conference" | "Workshop";
  timing: string;
  organizer: string;
  location: string;
  tags: string[];
}

interface DevNode {
  id: string;
  initials: string;
  name: string;
  role: string;
  zone: string;
  x: string; // percentage positions
  y: string;
}

export default function MapDiscovery() {
  const [searchQuery, setSearchQuery] = useState("");
  const [zoomLevel, setZoomLevel] = useState(1);
  const [selectedNode, setSelectedNode] = useState<DevNode | null>(null);
  
  // Dropdown states
  const [showRadiusDropdown, setShowRadiusDropdown] = useState(false);
  const [selectedRadius, setSelectedRadius] = useState("10 km");
  const [showCommuteDropdown, setShowCommuteDropdown] = useState(false);
  const [selectedCommute, setSelectedCommute] = useState("Drive");

  const devNodes: DevNode[] = [
    { id: "1", initials: "AC", name: "Alex Chen", role: "Senior ML Engineer", zone: "Hinjewadi", x: "32%", y: "38%" },
    { id: "2", initials: "SJ", name: "Sarah Jenkins", role: "Lead Architect", zone: "Baner", x: "48%", y: "45%" },
    { id: "3", initials: "RV", name: "Rahul Verma", role: "Solidity Developer", zone: "Kothrud", x: "68%", y: "54%" },
    { id: "4", initials: "KK", name: "Kunal Kulkarni", role: "React Architect", zone: "Viman Nagar", x: "85%", y: "88%" }
  ];

  const networkEvents: NetworkEvent[] = [
    {
      title: "Global AI Hack",
      category: "Hackathon",
      timing: "Tomorrow",
      organizer: "Tech-Hub",
      location: "Hinjewadi IT Park",
      tags: ["AI/ML", "Python"],
    },
    {
      title: "Web3 Summit Pune",
      category: "Conference",
      timing: "Oct 28",
      organizer: "Blockchain Pune",
      location: "Baner Road Convention Space",
      tags: ["Blockchain"],
    },
    {
      title: "React Compiler Meetup",
      category: "Workshop",
      timing: "Nov 02",
      organizer: "Frontend Pune Devs",
      location: "Kothrud Hub",
      tags: ["React", "JS"],
    }
  ];

  // Filter events in the list
  const filteredEvents = useMemo(() => {
    return networkEvents.filter(e => 
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [searchQuery]);

  const handleZoom = () => {
    setZoomLevel(prev => prev === 2 ? 1 : prev + 0.5);
  };

  return (
    <PortalLayout>
      <div className="space-y-6 max-w-6xl h-[calc(100vh-8rem)] flex flex-col">
        
        {/* Top Header Filter controls bar */}
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-white/5 pb-4">
          
          {/* Map search */}
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search Pune events, locations, or tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#090f1d] border border-white/5 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none text-xs font-medium"
            />
          </div>

          {/* Action buttons pills */}
          <div className="flex items-center gap-2 flex-wrap">
            
            <button className="px-3.5 py-2 bg-slate-900 border border-white/5 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white rounded-lg flex items-center gap-1.5 transition-colors">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </button>

            {/* Radius Dropdown */}
            <div className="relative">
              <button
                onClick={() => { setShowRadiusDropdown(!showRadiusDropdown); setShowCommuteDropdown(false); }}
                className="px-3.5 py-2 bg-slate-900 border border-white/5 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white rounded-lg flex items-center gap-1 transition-colors"
              >
                <span>Radius: {selectedRadius}</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {showRadiusDropdown && (
                <div className="absolute top-11 left-0 z-50 w-32 bg-[#090f1d] border border-white/5 rounded-xl p-1.5 space-y-1 shadow-lg shadow-black/40">
                  {["5 km", "10 km", "15 km", "25 km"].map((rad) => (
                    <button
                      key={rad}
                      onClick={() => { setSelectedRadius(rad); setShowRadiusDropdown(false); }}
                      className="w-full text-left px-2.5 py-1.5 text-[10px] font-semibold text-slate-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-between"
                    >
                      {rad}
                      {selectedRadius === rad && <Check className="h-3 w-3 text-brand-blue" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Commute Dropdown */}
            <div className="relative">
              <button
                onClick={() => { setShowCommuteDropdown(!showCommuteDropdown); setShowRadiusDropdown(false); }}
                className="px-3.5 py-2 bg-slate-900 border border-white/5 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white rounded-lg flex items-center gap-1 transition-colors"
              >
                <span>Commute: {selectedCommute}</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {showCommuteDropdown && (
                <div className="absolute top-11 left-0 z-50 w-32 bg-[#090f1d] border border-white/5 rounded-xl p-1.5 space-y-1 shadow-lg shadow-black/40">
                  {["Drive", "Transit", "Bike", "Walk"].map((comm) => (
                    <button
                      key={comm}
                      onClick={() => { setSelectedCommute(comm); setShowCommuteDropdown(false); }}
                      className="w-full text-left px-2.5 py-1.5 text-[10px] font-semibold text-slate-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-between"
                    >
                      {comm}
                      {selectedCommute === comm && <Check className="h-3 w-3 text-brand-blue" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

          </div>

        </section>

        {/* Map Workspace split */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
          
          {/* LEFT PANEL: Interactive Pune Heatmap Canvas */}
          <div className="lg:col-span-9 relative border border-white/5 bg-[#080d19] rounded-2xl overflow-hidden cyber-grid flex items-center justify-center shadow-inner">
            
            {/* Edge masking */}
            <div className="absolute inset-0 bg-radial-gradient from-transparent via-[#080d19]/40 to-[#080d19] pointer-events-none" />

            {/* HEATMAP COLOR GRADIENT OVERLAY CIRCLES (3D talent density blobs) */}
            <div
              className="absolute rounded-full transition-all duration-700 pointer-events-none"
              style={{
                width: `${400 * zoomLevel}px`,
                height: `${400 * zoomLevel}px`,
                background: "radial-gradient(circle, rgba(168,85,247,0.12) 0%, rgba(59,130,246,0.06) 50%, transparent 100%)",
                transform: "translate(-15%, -10%)"
              }}
            />
            <div
              className="absolute rounded-full transition-all duration-700 pointer-events-none"
              style={{
                width: `${350 * zoomLevel}px`,
                height: `${350 * zoomLevel}px`,
                background: "radial-gradient(circle, rgba(59,130,246,0.1) 0%, rgba(79,70,229,0.04) 50%, transparent 100%)",
                transform: "translate(15%, 15%)"
              }}
            />
            <div
              className="absolute rounded-full transition-all duration-700 pointer-events-none"
              style={{
                width: `${300 * zoomLevel}px`,
                height: `${300 * zoomLevel}px`,
                background: "radial-gradient(circle, rgba(148,163,184,0.08) 0%, rgba(7,10,19,0.02) 60%, transparent 100%)",
                transform: "translate(-25%, 35%)"
              }}
            />

            {/* Clickable Developer nodes */}
            {devNodes.map((node) => (
              <button
                key={node.id}
                onClick={() => setSelectedNode(selectedNode?.id === node.id ? null : node)}
                className="absolute flex items-center justify-center h-7 w-7 rounded-full bg-brand-indigo border border-brand-blue text-[8px] font-mono font-extrabold text-white shadow-[0_0_8px_rgba(79,70,229,0.8)] hover:scale-110 active:scale-95 transition-all z-20 cursor-pointer"
                style={{
                  top: node.y,
                  left: node.x,
                  transform: `scale(${zoomLevel})`
                }}
              >
                {node.initials}
              </button>
            ))}

            {/* Interactive Selected Developer profile Popover */}
            {selectedNode && (
              <div
                className="absolute z-30 glass-panel rounded-xl p-4 shadow-xl border border-white/5 w-52 space-y-2 pointer-events-auto"
                style={{
                  top: `calc(${selectedNode.y} - 80px)`,
                  left: `calc(${selectedNode.x} - 90px)`
                }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h5 className="text-[11px] font-bold text-white tracking-wide">{selectedNode.name}</h5>
                    <p className="text-[9px] text-brand-blue font-semibold uppercase">{selectedNode.role}</p>
                  </div>
                  <span className="text-[8px] bg-slate-900 border border-white/5 text-slate-400 px-1.5 py-0.5 rounded">
                    {selectedNode.zone}
                  </span>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => setSelectedNode(null)}
                    className="text-[8px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-300"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            {/* Zoom Action Controls */}
            <div className="absolute bottom-6 right-6 z-20">
              <button
                onClick={handleZoom}
                className="h-10 w-10 bg-slate-900 hover:bg-[#131b34] border border-white/5 text-slate-400 hover:text-white rounded-full flex items-center justify-center shadow-lg transition-all"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>

            {/* Heatmap Density scale label */}
            <div className="absolute bottom-6 left-6 z-20 flex items-center gap-2.5 text-[9px] font-bold uppercase tracking-widest text-slate-500">
              <span>Density Heatmap</span>
              <div className="h-1.5 w-24 rounded-full bg-gradient-to-r from-brand-blue/30 via-brand-purple/60 to-brand-purple" />
            </div>

          </div>

          {/* RIGHT PANEL: Pune Network Active Events list */}
          <div className="lg:col-span-3 glass-panel rounded-2xl p-5 border border-white/5 flex flex-col min-h-0 select-none">
            
            <div className="space-y-1 pb-3 border-b border-white/5 flex-shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                Pune Network
              </span>
              <span className="text-[9px] font-medium text-slate-500 tracking-wide block">
                24 active events in view
              </span>
            </div>

            {/* Scrolling list */}
            <div className="flex-1 overflow-y-auto space-y-4 pt-4 scrollbar-none pr-1">
              {filteredEvents.map((event, idx) => (
                <div key={idx} className="p-3.5 bg-[#090e19] border border-white/5 rounded-xl hover:border-brand-blue/20 transition-all space-y-2.5 cursor-pointer">
                  
                  <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider">
                    <span className="px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                      {event.category}
                    </span>
                    <span className="text-slate-500">{event.timing}</span>
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-200 tracking-wide">{event.title}</h4>
                    <p className="text-[9px] text-slate-500 font-medium tracking-wide">Organized by {event.organizer}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1 text-[9px] font-semibold text-slate-400 truncate">
                      <MapPin className="h-3 w-3 text-slate-500" />
                      <span>{event.location}</span>
                    </div>

                    <div className="flex gap-1 flex-shrink-0">
                      {event.tags.map((tag) => (
                        <span key={tag} className="text-[7px] font-mono font-bold bg-slate-900 border border-white/5 text-slate-400 px-1 py-0.2 rounded">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                </div>
              ))}
            </div>

          </div>

        </div>

      </div>
    </PortalLayout>
  );
}
