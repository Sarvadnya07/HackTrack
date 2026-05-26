"use client";

import { Award, BookOpen, Clock, Play, Sparkles, Star } from "lucide-react";
import { useState } from "react";

interface Resource {
  id: string;
  title: string;
  category: string;
  type: string; // "Course" | "Tutorial" | "Roadmap"
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  rating: number;
  duration: string;
  enrolledCount: number;
  image: string;
}

interface KnowledgeResourceCardProps {
  resource: Resource;
}

export default function KnowledgeResourceCard({ resource }: KnowledgeResourceCardProps) {
  const [enrolled, setEnrolled] = useState(false);

  return (
    <div className="glass-panel p-4 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 hover:border-brand-blue/20 transition-all duration-300 relative overflow-hidden flex flex-col justify-between h-full group">
      <div className="space-y-4">
        {/* Resource Banner image emulator */}
        <div className="h-28 w-full rounded-xl bg-slate-900 border border-white/5 relative overflow-hidden flex items-center justify-center">
          <div className="absolute inset-0 bg-cover bg-center opacity-40 group-hover:scale-105 transition-transform duration-500" style={{ backgroundImage: `url(${resource.image})` }} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c1020] to-transparent" />
          
          <span className="absolute top-2.5 left-2.5 text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue z-10">
            {resource.type}
          </span>

          <span className="absolute top-2.5 right-2.5 text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded bg-brand-purple/10 border border-brand-purple/20 text-brand-purple z-10 flex items-center gap-0.5">
            <Sparkles className="h-2.5 w-2.5 animate-pulse" /> {resource.difficulty}
          </span>

          {/* Quick Play hover Overlay */}
          <button className="h-10 w-10 rounded-full bg-brand-blue text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 z-10 shadow-[0_0_15px_rgba(79,140,255,0.4)]">
            <Play className="h-4.5 w-4.5 fill-white ml-0.5" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-1.5">
          <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">{resource.category}</span>
          <h4 className="text-xs font-bold text-slate-200 group-hover:text-brand-blue transition-colors leading-snug">
            {resource.title}
          </h4>
        </div>
      </div>

      {/* Metrics and CTA */}
      <div className="space-y-3 pt-3 border-t border-white/5 mt-4">
        <div className="flex items-center justify-between text-[9px] font-semibold text-slate-500">
          <div className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            <span>{resource.duration}</span>
          </div>

          <div className="flex items-center gap-1 text-amber-500">
            <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
            <span>{resource.rating.toFixed(1)}</span>
          </div>

          <div>
            <span>{resource.enrolledCount.toLocaleString()} learning</span>
          </div>
        </div>

        <button
          onClick={() => setEnrolled(!enrolled)}
          className={`w-full py-2 text-[9px] font-extrabold uppercase tracking-wider transition-all rounded-lg flex items-center justify-center gap-1 ${
            enrolled
              ? "bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald"
              : "bg-slate-900 border border-white/10 hover:border-brand-blue hover:text-white"
          }`}
        >
          {enrolled ? "Enrolled & Ready" : "Start Learning Path"}
        </button>
      </div>
    </div>
  );
}
