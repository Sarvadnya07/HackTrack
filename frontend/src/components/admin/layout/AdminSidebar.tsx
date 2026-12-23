import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdminStore } from "@/store/admin/useAdminStore";
import { 
  LayoutDashboard, ShieldAlert, Activity, BarChart, Settings, 
  BrainCircuit, Database, ScrollText, FlaskConical, ChevronLeft
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminLink {
  name: string;
  href: string;
  icon: LucideIcon;
}

export function AdminSidebar() {
  const pathname = usePathname();
  const { isSidebarOpen, toggleSidebar } = useAdminStore();

  const primaryLinks = [
    { name: "Overview", href: "/overview", icon: LayoutDashboard },
    { name: "Moderation", href: "/overview/moderation", icon: ShieldAlert },
    { name: "Operations", href: "/overview/operations", icon: Activity },
    { name: "Analytics", href: "/overview/analytics", icon: BarChart },
    { name: "Settings", href: "/overview/settings", icon: Settings },
  ];

  const secondaryLinks = [
    { name: "AI Ops", href: "/overview/ai", icon: BrainCircuit },
    { name: "Scrapers", href: "/overview/scrapers", icon: Database },
    { name: "Logs", href: "/overview/logs", icon: ScrollText },
    { name: "Labs", href: "/overview/labs", icon: FlaskConical },
  ];

  const renderLinks = (links: AdminLink[]) => (
    <div className="space-y-0.5">
      {links.map((link) => {
        const Icon = link.icon;
        const isActive = pathname === link.href;
        return (
          <Link
            key={link.name}
            href={link.href}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group",
              isActive 
                ? "bg-[#4F8CFF]/10 text-[#4F8CFF] font-semibold" 
                : "text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/5"
            )}
          >
            <Icon className={cn("h-4 w-4 shrink-0 transition-colors", isActive ? "text-[#4F8CFF]" : "text-[#94A3B8] group-hover:text-[#F8FAFC]")} />
            {isSidebarOpen && <span>{link.name}</span>}
          </Link>
        );
      })}
    </div>
  );

  return (
    <aside className={cn(
      "border-r border-white/10 bg-[#0B1020] flex flex-col shrink-0 transition-all duration-300 relative",
      isSidebarOpen ? "w-64" : "w-16"
    )}>
      
      <div className="h-14 flex items-center justify-between px-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="h-6 w-6 rounded bg-gradient-to-tr from-[#8B5CF6] to-[#4F8CFF] flex items-center justify-center shrink-0">
            <ShieldAlert className="h-3 w-3 text-white" />
          </div>
          {isSidebarOpen && (
            <span className="font-bold tracking-tight text-white whitespace-nowrap">Ops Console</span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-4 px-2 space-y-6">
        <div>
          {isSidebarOpen && (
            <span className="px-3 text-[10px] font-bold uppercase tracking-widest text-[#94A3B8] mb-2 block">
              Primary
            </span>
          )}
          {renderLinks(primaryLinks)}
        </div>

        <div>
          {isSidebarOpen && (
            <span className="px-3 text-[10px] font-bold uppercase tracking-widest text-[#94A3B8] mb-2 block">
              Infrastructure
            </span>
          )}
          {renderLinks(secondaryLinks)}
        </div>
      </div>

      <div className="p-2 border-t border-white/10">
        <button
          onClick={toggleSidebar}
          className="w-full flex items-center justify-center p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors"
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform", !isSidebarOpen && "rotate-180")} />
        </button>
      </div>

    </aside>
  );
}
