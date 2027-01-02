"use client";

import Link from "next/link";
import { useState } from "react";
import { Info } from "lucide-react";
import { WorkspaceSidebar } from "@/components/workspace/WorkspaceSidebar";
import { SlideCanvas } from "@/components/workspace/SlideCanvas";

const MOCK_SLIDES = [
  {
    id: 1,
    title: "1. The Problem",
    canvasTitle: "The Problem:",
    canvasBold: "Legacy friction",
    canvasHighlight: "costs B2B $2T",
    canvasEnd: "annually.",
    speakerNotes: "Highlight the $2T tied up in slow settlement.",
  }
];

export default function Workspace() {
  const [activeSidebarItem, setActiveSidebarItem] = useState("Roadmaps");

  return (
    <div className="h-[calc(100vh-4rem)] w-full flex flex-col bg-[#070a13] text-slate-300 overflow-hidden">
      <div
        role="status"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 shrink-0"
      >
        <div className="flex items-start sm:items-center gap-2">
          <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
          <p>
            <span className="font-bold uppercase tracking-wider text-amber-300 mr-1.5">
              Preview / Sample Data
            </span>
            Live backend data for the workspace module is not yet connected. Showing a sample pitch slide.
          </p>
        </div>
        <Link
          href="/discover"
          className="shrink-0 self-start sm:self-center text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 transition-colors"
        >
          Browse live events
        </Link>
      </div>
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <WorkspaceSidebar activeItem={activeSidebarItem} setActiveItem={setActiveSidebarItem} />
        <SlideCanvas slide={MOCK_SLIDES[0]} />
      </div>
    </div>
  );
}
