import { LayoutDashboard, BarChart, Map, Layers, FolderOpen, Settings, Plus, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WorkspaceSidebar({ activeItem, setActiveItem }: { activeItem: string, setActiveItem: (val: string) => void }) {
  return (
    <aside className="w-56 border-r border-white/5 bg-[#090f1d] p-4 flex flex-col justify-between shrink-0 overflow-y-auto">
      <div className="space-y-5">
        <Button className="w-full bg-gradient-to-r from-brand-indigo to-brand-blue text-white" size="sm">
          <Plus className="h-3.5 w-3.5 mr-2" /> New Analysis
        </Button>
        <nav className="space-y-1">
          {[
            { name: "Dashboard", icon: LayoutDashboard },
            { name: "Idea Analysis", icon: BarChart },
            { name: "Roadmaps", icon: Map },
            { name: "Tech Stacks", icon: Layers },
            { name: "Saved Reports", icon: FolderOpen },
            { name: "Settings", icon: Settings },
          ].map(item => {
            const Icon = item.icon;
            const isActive = activeItem === item.name;
            return (
              <button
                key={item.name}
                onClick={() => setActiveItem(item.name)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                  isActive 
                    ? "bg-brand-indigo/15 text-brand-blue border-l-2 border-l-brand-purple font-bold" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? "text-brand-blue" : "text-slate-500"}`} />
                {item.name}
              </button>
            );
          })}
        </nav>
      </div>
      <div className="pt-4 border-t border-white/5 space-y-2">
        <span className="text-[8.5px] font-extrabold uppercase tracking-widest text-slate-500 block">Core Engine</span>
        <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-400 bg-white/5 p-2 rounded-lg border border-white/5">
          <Radio className="h-3.5 w-3.5 text-brand-emerald animate-pulse" />
          <span>Pipeline Online</span>
        </div>
      </div>
    </aside>
  );
}
