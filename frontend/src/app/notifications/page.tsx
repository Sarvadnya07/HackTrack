"use client";

import PortalLayout from "@/components/PortalLayout";
import { ShieldAlert, Users, Award, TrendingUp, CheckCircle, XCircle, ChevronDown, RotateCw, ExternalLink, Filter } from "lucide-react";
import { useState, useMemo } from "react";

interface AlertItem {
  id: string;
  category: "Trending" | "Team Invitations" | "Deadlines" | "Recommendations";
  priority: "High" | "Normal" | "Low";
  timeLabel: string;
  title: string;
  description: string;
  icon: any;
  actions: string[];
  section: "Today" | "Yesterday";
}

export default function Notifications() {
  const [showTrending, setShowTrending] = useState(true);
  const [showInvites, setShowInvites] = useState(true);
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [showRecs, setShowRecs] = useState(false);
  const [selectedPriority, setSelectedPriority] = useState<"High" | "Normal" | "Low" | "All">("All");
  
  // Interactive list of notifications
  const [alerts, setAlerts] = useState<AlertItem[]>([
    {
      id: "alert-1",
      category: "Deadlines",
      priority: "High",
      timeLabel: "2 hours ago",
      title: "Critical Vulnerability Patch Required",
      description: "Security scan detected high-severity CVE-2023-XYZ in repository core-auth-service. Action required before next deployment cycle.",
      icon: ShieldAlert,
      actions: ["Review Patch", "Dismiss"],
      section: "Today",
    },
    {
      id: "alert-2",
      category: "Team Invitations",
      priority: "Normal",
      timeLabel: "4 hours ago",
      title: "Project Invitation: Project Nebula",
      description: "Sarah Jenkins invited you to join the architecture planning committee for the Q3 Nebula initiation.",
      icon: Users,
      actions: ["Accept Invite", "Decline"],
      section: "Today",
    },
    {
      id: "alert-3",
      category: "Trending",
      priority: "Low",
      timeLabel: "Yesterday, 14:30",
      title: "Trending Repository in your Network",
      description: "The repository rust-wasm-runtime is trending among engineers you follow. It has gained 450+ stars this week.",
      icon: TrendingUp,
      actions: ["Star", "Explore"],
      section: "Yesterday",
    },
    {
      id: "alert-4",
      category: "Recommendations",
      priority: "Normal",
      timeLabel: "Yesterday, 09:15",
      title: "AI Match: Senior Rust Engineer Role",
      description: "Based on your recent open-source contributions, you have a 94% skill match for a new opening at Quantum Dynamics.",
      icon: Award,
      actions: ["View Match Details"],
      section: "Yesterday",
    }
  ]);

  const [inviteStatus, setInviteStatus] = useState<"pending" | "accepted" | "declined">("pending");

  // Dynamic filter pipeline
  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      // 1. Filter by categories checklists
      if (alert.category === "Trending" && !showTrending) return false;
      if (alert.category === "Team Invitations" && !showInvites) return false;
      if (alert.category === "Deadlines" && !showDeadlines) return false;
      if (alert.category === "Recommendations" && !showRecs) return false;

      // 2. Filter by priority pills
      if (selectedPriority !== "All" && alert.priority !== selectedPriority) return false;

      return true;
    });
  }, [alerts, showTrending, showInvites, showDeadlines, showRecs, selectedPriority]);

  // Actions handling
  const handleDismiss = (id: string) => {
    setAlerts(alerts.filter(a => a.id !== id));
  };

  const handleActionClick = (alertId: string, actionName: string) => {
    if (actionName === "Dismiss") {
      handleDismiss(alertId);
    } else if (actionName === "Accept Invite") {
      setInviteStatus("accepted");
      // Replace description with successful status
      setAlerts(alerts.map(a => a.id === alertId ? { ...a, description: "You have accepted the invite to join Project Nebula.", actions: [] } : a));
    } else if (actionName === "Decline") {
      setInviteStatus("declined");
      setAlerts(alerts.map(a => a.id === alertId ? { ...a, description: "You have declined the invite.", actions: [] } : a));
    }
  };

  return (
    <PortalLayout>
      <div className="space-y-6 max-w-6xl">
        
        {/* Main Header description */}
        <section className="border-b border-white/5 pb-4">
          <h2 className="text-2xl font-bold tracking-tight text-white">Notifications Center</h2>
          <p className="text-xs font-semibold text-slate-400 tracking-wide mt-1">
            Centralized feed of AI-prioritized alerts and system events.
          </p>
        </section>

        {/* Categories, Priority and Feed split layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT SUB-COLUMN: Categories Checklists & Priorities */}
          <div className="lg:col-span-3 space-y-6">
            
            {/* Category Card */}
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block border-b border-white/5 pb-2">
                Categories
              </span>

              <div className="space-y-3 pt-1">
                {[
                  { label: "Trending", count: 12, state: showTrending, setter: setShowTrending },
                  { label: "Team Invitations", count: 3, state: showInvites, setter: setShowInvites },
                  { label: "Deadlines", count: 2, state: showDeadlines, setter: setShowDeadlines },
                  { label: "Recommendations", count: 5, state: showRecs, setter: setShowRecs }
                ].map((cat) => (
                  <label key={cat.label} className="flex items-center justify-between cursor-pointer group text-xs text-slate-400 hover:text-slate-200 transition-colors">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={cat.state}
                        onChange={() => cat.setter(!cat.state)}
                        className="sr-only"
                      />
                      <div className={`h-4.5 w-4.5 rounded border flex items-center justify-center transition-all ${
                        cat.state
                          ? "bg-brand-indigo/15 border-brand-indigo text-brand-blue"
                          : "border-slate-800 bg-slate-900 group-hover:border-slate-600"
                      }`}>
                        {cat.state && <CheckCircle className="h-3.5 w-3.5 text-brand-blue fill-brand-blue/10 stroke-[2]" />}
                      </div>
                      <span className="font-semibold tracking-wide">{cat.label}</span>
                    </div>

                    <span className="font-mono text-[9px] text-slate-500 font-bold bg-[#090f1d] px-2 py-0.5 rounded-full border border-white/5">
                      {cat.count}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Priority pills Card */}
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block border-b border-white/5 pb-2">
                Priority
              </span>

              <div className="flex flex-wrap gap-2 pt-1">
                {(["All", "High", "Normal", "Low"] as const).map((pri) => (
                  <button
                    key={pri}
                    onClick={() => setSelectedPriority(pri)}
                    className={`text-[9px] font-bold uppercase tracking-wider px-3.5 py-2 rounded-lg border transition-all ${
                      selectedPriority === pri
                        ? "bg-brand-indigo/10 border-brand-indigo/40 text-brand-blue"
                        : "bg-slate-900 border-white/5 text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {pri}
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* MAIN ALERTS FEED (Today and Yesterday partitions) */}
          <div className="lg:col-span-9 space-y-8">
            
            {filteredAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 border border-dashed border-white/5 rounded-2xl bg-[#090f1d]/20 text-center px-6">
                <Users className="h-7 w-7 text-slate-600 mb-4" />
                <p className="text-slate-400 text-sm font-semibold tracking-wide">All caught up!</p>
                <p className="text-[10px] text-slate-500 mt-1 max-w-xs font-medium">No alerts found matching your active categories or priorities.</p>
              </div>
            ) : (
              <div className="space-y-8">
                
                {/* 1. TODAY FEED */}
                {filteredAlerts.some(a => a.section === "Today") && (
                  <div className="space-y-4">
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-500 block border-b border-white/5 pb-1">
                      Today
                    </span>

                    <div className="space-y-4">
                      {filteredAlerts.filter(a => a.section === "Today").map((alert) => {
                        const Icon = alert.icon;
                        const isHigh = alert.priority === "High";
                        return (
                          <div
                            key={alert.id}
                            className={`glass-panel rounded-2xl p-5 border transition-all duration-300 relative flex items-start gap-4 ${
                              isHigh 
                                ? "border-red-500/20 bg-gradient-to-br from-red-950/5 via-[#0e1324] to-[#070a13]" 
                                : "border-white/5"
                            }`}
                          >
                            {/* Alert Icon */}
                            <div className={`p-2.5 rounded-xl border flex-shrink-0 ${
                              isHigh 
                                ? "bg-red-950/20 border-red-500/20 text-red-400" 
                                : "bg-slate-900 border-white/5 text-brand-blue"
                            }`}>
                              <Icon className="h-5 w-5" />
                            </div>

                            {/* Alert Content */}
                            <div className="flex-1 space-y-3">
                              
                              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                                <span className={`uppercase font-bold tracking-widest ${
                                  isHigh ? "text-red-400" : "text-slate-400"
                                }`}>
                                  {alert.category} • {alert.priority}
                                </span>
                                <span>{alert.timeLabel}</span>
                              </div>

                              <div className="space-y-1">
                                <h4 className="text-sm font-bold text-slate-100 tracking-wide">
                                  {alert.title}
                                </h4>
                                <p className="text-xs text-slate-400 font-normal leading-relaxed">
                                  {alert.description}
                                </p>
                              </div>

                              {/* Action buttons */}
                              {alert.actions.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2.5 pt-1.5">
                                  {alert.actions.map((act) => {
                                    const isHighlight = act === "Review Patch" || act === "Accept Invite";
                                    return (
                                      <button
                                        key={act}
                                        onClick={() => handleActionClick(alert.id, act)}
                                        className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider transition-all rounded-lg ${
                                          isHighlight
                                            ? isHigh
                                              ? "bg-red-500/10 border border-red-500/25 text-red-400 hover:bg-red-500/20"
                                              : "bg-brand-indigo/10 border border-brand-indigo/25 text-brand-blue hover:bg-brand-indigo/20"
                                            : "bg-slate-900 border border-white/5 text-slate-400 hover:text-white"
                                        }`}
                                      >
                                        {act}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                            </div>

                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. YESTERDAY FEED */}
                {filteredAlerts.some(a => a.section === "Yesterday") && (
                  <div className="space-y-4">
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-500 block border-b border-white/5 pb-1">
                      Yesterday
                    </span>

                    <div className="space-y-4">
                      {filteredAlerts.filter(a => a.section === "Yesterday").map((alert) => {
                        const Icon = alert.icon;
                        const isMatch = alert.actions.includes("View Match Details");
                        return (
                          <div
                            key={alert.id}
                            className="glass-panel rounded-2xl p-5 border border-white/5 relative flex items-start gap-4 hover:border-slate-800 transition-colors"
                          >
                            {/* Alert Icon */}
                            <div className="p-2.5 rounded-xl border bg-slate-900 border-white/5 text-slate-500 flex-shrink-0">
                              <Icon className="h-5 w-5" />
                            </div>

                            {/* Alert Content */}
                            <div className="flex-1 space-y-3">
                              
                              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                                <span className="uppercase font-bold tracking-widest text-slate-400">
                                  {alert.category}
                                </span>
                                <span>{alert.timeLabel}</span>
                              </div>

                              <div className="space-y-1">
                                <h4 className="text-sm font-bold text-slate-100 tracking-wide">
                                  {alert.title}
                                </h4>
                                <p className="text-xs text-slate-400 font-normal leading-relaxed">
                                  {alert.description}
                                </p>
                              </div>

                              {/* Actions */}
                              {isMatch ? (
                                <div className="pt-1 flex items-center">
                                  <a
                                    href="/recommendations"
                                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple transition-all group"
                                  >
                                    View Match Details
                                    <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                                  </a>
                                </div>
                              ) : (
                                alert.actions.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-2.5 pt-1.5">
                                    {alert.actions.map((act) => (
                                      <button
                                        key={act}
                                        onClick={() => handleActionClick(alert.id, act)}
                                        className="px-4 py-2 bg-slate-900 border border-white/5 text-slate-400 hover:text-white text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all"
                                      >
                                        {act}
                                      </button>
                                    ))}
                                  </div>
                                )
                              )}

                            </div>

                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              </div>
            )}

            {/* Load More Trigger */}
            {filteredAlerts.length > 0 && (
              <div className="pt-4 flex justify-center">
                <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#090f1d] border border-white/5 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-white rounded-xl transition-all">
                  <RotateCw className="h-3.5 w-3.5" />
                  Load Older Events
                </button>
              </div>
            )}

          </div>

        </div>

      </div>
    </PortalLayout>
  );
}
