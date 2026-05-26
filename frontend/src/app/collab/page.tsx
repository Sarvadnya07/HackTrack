"use client";

import PortalLayout from "@/components/PortalLayout";
import CollaborationBoard from "@/components/shared/CollaborationBoard";
import { Users, AlertCircle, Sparkles, MessageSquare, Clipboard } from "lucide-react";

export default function TeamCollaborationWorkspace() {
  return (
    <PortalLayout>
      <div className="space-y-8 max-w-6xl">
        
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Users className="h-6 w-6 text-brand-blue" />
              Team Collaboration Workspace
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Hackathon planning boards, shared documents, and real-time team task management metrics.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[9px] font-bold text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-2.5 py-1 rounded-full uppercase tracking-wider animate-pulse-slow">
            <Sparkles className="h-4 w-4" /> Workspace Online
          </div>
        </section>

        {/* Core Collaboration split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: Kanban board */}
          <div className="lg:col-span-8">
            <CollaborationBoard />
          </div>

          {/* RIGHT: Team Analytics & Shared Links */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Team Synergy widget */}
            <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4">
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Workspace Performance</span>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Synergy Analytics</h4>

              <div className="space-y-3 pt-2">
                <div className="space-y-1">
                  <div className="flex justify-between text-[9px] font-bold text-slate-400">
                    <span>Task Completion Velocity</span>
                    <span className="text-brand-blue">94%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-blue" style={{ width: "94%" }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[9px] font-bold text-slate-400">
                    <span>Active Communication Match</span>
                    <span className="text-brand-purple">88%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-purple" style={{ width: "88%" }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Pinned Resource Links */}
            <div className="glass-panel p-5 bg-[#121826] border border-white/5 rounded-2xl space-y-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Clipboard className="h-4 w-4 text-brand-blue" /> Pinned Team Assets
              </h4>

              <div className="space-y-3">
                {[
                  { label: "Git Monorepo", link: "github.com/hacktrack/monorepo" },
                  { label: "Figma App UI Mockups", link: "figma.com/design/hacktrack-ui" },
                  { label: "Gemini AI API documentation", link: "ai.google.dev/docs" }
                ].map((item, idx) => (
                  <div key={idx} className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-[10px] font-semibold text-slate-300">
                    <span>{item.label}</span>
                    <a href={`https://${item.link}`} target="_blank" rel="noreferrer" className="text-brand-purple hover:underline font-mono">
                      visit
                    </a>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>

      </div>
    </PortalLayout>
  );
}
