"use client";

import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";
import { CommandPalette } from "../command/CommandPalette";
import { useEffect } from "react";

export function AdminShell({ children }: { children: React.ReactNode }) {
  // Prevent hydration mismatch on route transition
  useEffect(() => {
    document.body.classList.add("admin-theme");
    return () => document.body.classList.remove("admin-theme");
  }, []);

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#0B1020] text-[#F8FAFC] font-sans selection:bg-[#4F8CFF]/30">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <AdminTopbar />
        <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-[#0B1020]">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}
