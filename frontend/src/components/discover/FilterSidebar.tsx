import { SlidersHorizontal, ChevronDown, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

const areas = ["Hinjewadi", "Kothrud", "Baner", "Viman Nagar"];

export function FilterSidebar({ selectedAreas, toggleArea, clearAllFilters }: any) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-slate-200 tracking-wide flex items-center gap-2">
            <SlidersHorizontal className="h-4.5 w-4.5 text-brand-blue" />
            Filters
          </h2>
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block pl-6">Pune District</span>
        </div>
        <button
          onClick={clearAllFilters}
          className="text-xs font-semibold text-brand-blue hover:text-brand-purple transition-colors uppercase tracking-wider"
        >
          Clear All
        </button>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Area Filters (Pune)</span>
          <ChevronDown className="h-4 w-4 text-slate-500" />
        </div>

        <div className="space-y-2.5">
          {areas.map((area) => {
            const isChecked = selectedAreas.includes(area);
            return (
              <label key={area} className="flex items-center gap-3 cursor-pointer group text-sm text-slate-400 hover:text-slate-200 transition-colors">
                <div className="relative flex items-center justify-center">
                  <input type="checkbox" checked={isChecked} onChange={() => toggleArea(area)} className="sr-only" />
                  <div className={`h-4.5 w-4.5 rounded border transition-all duration-200 flex items-center justify-center ${
                    isChecked ? "bg-brand-indigo/20 border-brand-indigo text-brand-blue" : "border-white/10 bg-transparent group-hover:border-white/20"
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
    </div>
  );
}
