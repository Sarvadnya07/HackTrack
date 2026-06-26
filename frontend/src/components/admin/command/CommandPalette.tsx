import { useEffect, useRef } from "react";
import { useAdminStore } from "@/store/admin/useAdminStore";
import { Search, X, Folder, Users, Settings, Activity } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

export function CommandPalette() {
  const { isCommandPaletteOpen, setCommandPaletteOpen } = useAdminStore();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
      if (e.key === "Escape") {
        setCommandPaletteOpen(false);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [setCommandPaletteOpen]);

  useEffect(() => {
    if (isCommandPaletteOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isCommandPaletteOpen]);

  if (!isCommandPaletteOpen) return null;

  return (
    <AnimatePresence>
      {isCommandPaletteOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCommandPaletteOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="fixed top-[15vh] left-1/2 -translate-x-1/2 w-full max-w-xl bg-[#161F33] border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden flex flex-col"
          >
            <div className="flex items-center px-4 py-3 border-b border-white/5 gap-3">
              <Search className="h-4 w-4 text-[#94A3B8]" />
              <input
                ref={inputRef}
                className="flex-1 bg-transparent border-none focus:outline-none text-sm text-white placeholder:text-[#94A3B8]"
                placeholder="Type a command or search..."
              />
              <button 
                onClick={() => setCommandPaletteOpen(false)}
                className="p-1 text-[#94A3B8] hover:text-white rounded-md hover:bg-white/5 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <div className="max-h-80 overflow-y-auto p-2">
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">
                Suggestions
              </div>
              {[
                { icon: Folder, label: "View all Events", k: "E" },
                { icon: Users, label: "Manage Users", k: "U" },
                { icon: Activity, label: "System Health", k: "H" },
                { icon: Settings, label: "Global Settings", k: "S" },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <button
                    key={idx}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-[#4F8CFF]/10 text-sm text-[#F8FAFC] group transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4 text-[#94A3B8] group-hover:text-[#4F8CFF]" />
                      <span>{item.label}</span>
                    </div>
                    <div className="hidden group-hover:flex items-center gap-1 text-[10px] font-mono text-[#4F8CFF]">
                      <span>⌘</span>
                      <span>{item.k}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
