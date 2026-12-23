import { SlidersHorizontal } from "lucide-react";

export interface DiscoverFilters {
  category: string;
  event_type: string;
  start_from: string;
  start_to: string;
  city: string;
  difficulty: string;
}

interface FilterSidebarProps {
  filters: DiscoverFilters;
  onChange: (key: keyof DiscoverFilters, value: string) => void;
  clearAllFilters: () => void;
}

const inputClassName = "w-full rounded-lg border border-white/10 bg-[#090f1d] px-3 py-2 text-sm text-slate-200 outline-none transition focus:border-brand-blue/40";

export function FilterSidebar({ filters, onChange, clearAllFilters }: FilterSidebarProps) {
  return (
    <aside className="space-y-5 rounded-2xl border border-white/5 bg-[#090e19] p-5" aria-label="Event filters">
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-200">
          <SlidersHorizontal className="h-4 w-4 text-brand-blue" /> Filters
        </h2>
        <button type="button" onClick={clearAllFilters} className="text-[10px] font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple">
          Clear all
        </button>
      </div>

      <label className="block space-y-1.5 text-xs font-medium text-slate-400">
        Category
        <input className={inputClassName} maxLength={100} value={filters.category} onChange={(event) => onChange("category", event.target.value)} placeholder="e.g. Hackathon" />
      </label>
      <label className="block space-y-1.5 text-xs font-medium text-slate-400">
        Event type
        <input className={inputClassName} maxLength={100} value={filters.event_type} onChange={(event) => onChange("event_type", event.target.value)} placeholder="e.g. Competition" />
      </label>
      <label className="block space-y-1.5 text-xs font-medium text-slate-400">
        City
        <input className={inputClassName} maxLength={120} value={filters.city} onChange={(event) => onChange("city", event.target.value)} placeholder="e.g. Pune" />
      </label>
      <label className="block space-y-1.5 text-xs font-medium text-slate-400">
        Difficulty
        <select className={inputClassName} value={filters.difficulty} onChange={(event) => onChange("difficulty", event.target.value)}>
          <option value="">Any difficulty</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
          <option value="all_levels">All levels</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5 text-xs font-medium text-slate-400">
          Starts after
          <input type="date" className={inputClassName} value={filters.start_from} onChange={(event) => onChange("start_from", event.target.value)} />
        </label>
        <label className="block space-y-1.5 text-xs font-medium text-slate-400">
          Starts before
          <input type="date" className={inputClassName} value={filters.start_to} onChange={(event) => onChange("start_to", event.target.value)} />
        </label>
      </div>
    </aside>
  );
}
