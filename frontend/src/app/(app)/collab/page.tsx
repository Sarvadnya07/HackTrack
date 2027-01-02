"use client";

import CollaborationBoard from "@/components/shared/CollaborationBoard";
import Link from "next/link";
import { Users, Clipboard, Info } from "lucide-react";

export default function TeamCollaborationWorkspace() {
  return (
    <>
      <div className="space-y-8 max-w-6xl">
        {/* Preview / Sample Data Notice */}
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <p>
              <span className="font-bold uppercase tracking-wider text-amber-300 mr-1.5">
                Preview / Sample Data
              </span>
              Live backend data for team collaboration workspaces is not yet connected. Showing static sample board and metrics.
            </p>
          </div>
          <Link
            href="/discover"
            className="shrink-0 self-start sm:self-center text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 transition-colors"
          >
            Browse live events
          </Link>
        </div>
        
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Users className="h-6 w-6 text-brand-blue" />
              Team Collaboration Workspace
            </h2>
            <p className="text-xs font-semibold text-slate-400 tracking-wide">
              Hackathon planning boards, shared documents, and team task management layout.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[9px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full uppercase tracking-wider">
            <Info className="h-3.5 w-3.5" /> Sample Preview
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
                  { label: "Figma App UI Mockups", link: null },
                  { label: "Gemini AI API documentation", link: "ai.google.dev/docs" }
                ].map((item, idx) => (
                  <div key={idx} className="p-3 bg-[#0c1020] border border-white/5 rounded-xl flex justify-between items-center text-[10px] font-semibold text-slate-300">
                    <span>{item.label}</span>
                    {item.link ? (
                      <a href={`https://${item.link}`} target="_blank" rel="noreferrer" className="text-brand-purple hover:underline font-mono">
                        visit
                      </a>
                    ) : (
                      <span className="text-slate-500 font-mono">Not linked yet</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>

      </div>
    </>
  );
}
