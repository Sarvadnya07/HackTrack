"use client";

import { useState } from "react";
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
    <div className="h-[calc(100vh-4rem)] w-full flex bg-[#070a13] text-slate-300 overflow-hidden">
      <WorkspaceSidebar activeItem={activeSidebarItem} setActiveItem={setActiveSidebarItem} />
      <SlideCanvas slide={MOCK_SLIDES[0]} />
    </div>
  );
}
