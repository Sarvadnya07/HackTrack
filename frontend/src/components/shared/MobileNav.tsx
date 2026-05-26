"use client";

import { Home, Compass, Sparkles, Bell, User, MessageSquare, Briefcase, Map, Folder } from "lucide-react";

interface MobileNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function MobileNav({ activeTab, setActiveTab }: MobileNavProps) {
  const tabs = [
    { id: "home", label: "Home", icon: Home },
    { id: "discover", label: "Explore", icon: Compass },
    { id: "recommendations", label: "Radar", icon: Sparkles },
    { id: "map", label: "Map", icon: Map },
    { id: "profile", label: "Profile", icon: User },
  ];

  return (
    <div className="w-full bg-[#121826]/90 backdrop-blur-md border-t border-white/5 flex items-center justify-around py-3 px-2 sticky bottom-0 z-50">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex flex-col items-center gap-1 relative group"
          >
            <div className={`p-1.5 rounded-xl transition-all duration-300 ${
              isActive 
                ? "bg-brand-blue/15 text-brand-blue" 
                : "text-slate-500 hover:text-slate-300"
            }`}>
              <Icon className="h-5 w-5" />
            </div>
            <span className={`text-[9px] font-bold tracking-wider uppercase ${
              isActive ? "text-brand-blue" : "text-slate-500"
            }`}>
              {tab.label}
            </span>
            {isActive && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 h-[3px] w-5 bg-brand-blue rounded-full shadow-[0_0_8px_rgba(79,140,255,0.6)]" />
            )}
          </button>
        );
      })}
    </div>
  );
}
