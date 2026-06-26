import { Search, Bell, Command } from "lucide-react";
import { useAdminStore } from "@/store/admin/useAdminStore";

export function AdminTopbar() {
  const { toggleCommandPalette } = useAdminStore();

  return (
    <header className="h-14 shrink-0 bg-[#0B1020] border-b border-white/10 flex items-center justify-between px-6 sticky top-0 z-40">
      
      {/* Breadcrumbs Placeholder */}
      <div className="flex items-center gap-2 text-sm font-medium text-[#94A3B8]">
        <span className="text-[#F8FAFC]">Overview</span>
      </div>

      <div className="flex items-center gap-4">
        
        {/* Command Palette Trigger */}
        <button
          onClick={toggleCommandPalette}
          className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-[#161F33] border border-white/10 rounded-md text-xs font-medium text-[#94A3B8] hover:text-white hover:border-white/20 transition-all w-64"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="flex-1 text-left">Search operations...</span>
          <div className="flex items-center gap-1">
            <Command className="h-3 w-3" />
            <span>K</span>
          </div>
        </button>

        {/* Notifications */}
        <button className="relative p-1.5 text-[#94A3B8] hover:text-white transition-colors">
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 bg-rose-500 rounded-full" />
        </button>

        {/* Profile */}
        <div className="h-7 w-7 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 border border-white/20 shrink-0" />
      </div>
    </header>
  );
}
