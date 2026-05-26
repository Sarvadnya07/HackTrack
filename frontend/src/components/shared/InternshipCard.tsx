"use client";

import { Award, Briefcase, Sparkles, MapPin, Calendar, Check } from "lucide-react";
import { useState } from "react";

interface Job {
  id: string;
  company: string;
  logo: string;
  role: string;
  location: string;
  stipend: string;
  type: string;
  skills: string[];
  aiScore: number;
  deadline: string;
}

interface InternshipCardProps {
  job: Job;
}

export default function InternshipCard({ job }: InternshipCardProps) {
  const [applied, setApplied] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 hover:border-brand-blue/20 transition-all duration-300 relative overflow-hidden flex flex-col justify-between gap-5 h-full group"
    >
      {/* Background Gradient Pulse on hover */}
      <div className={`absolute top-0 right-0 w-32 h-32 bg-brand-blue/5 blur-2xl pointer-events-none rounded-full transition-transform duration-500 ${
        hovered ? "scale-125" : ""
      }`} />

      {/* Main Block */}
      <div className="space-y-4">
        {/* Company and AI Score */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center font-bold text-white text-sm select-none">
              {job.logo}
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">{job.company}</h4>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                <MapPin className="h-3 w-3" />
                <span>{job.location}</span>
              </div>
            </div>
          </div>

          {/* AI Score Badge */}
          <div className="flex flex-col items-end gap-1">
            <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500">AI MATCH</span>
            <div className="flex items-center gap-1 text-[11px] font-bold text-brand-purple bg-brand-purple/10 border border-brand-purple/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider animate-pulse-slow">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{job.aiScore}%</span>
            </div>
          </div>
        </div>

        {/* Job Title and stipends */}
        <div className="space-y-1">
          <h3 className="text-base font-bold tracking-tight text-white leading-tight group-hover:text-brand-blue transition-colors">
            {job.role}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-400">
            <span className="text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-2 py-0.5 rounded uppercase tracking-wider">
              {job.stipend}
            </span>
            <span className="px-2 py-0.5 bg-slate-900 border border-white/5 rounded uppercase tracking-wider">
              {job.type}
            </span>
          </div>
        </div>

        {/* Skill tag list */}
        <div className="flex flex-wrap gap-1">
          {job.skills.map((skill, index) => (
            <span
              key={index}
              className="px-2 py-0.5 bg-slate-900 border border-white/5 text-[9px] font-mono text-slate-300 rounded"
            >
              {skill}
            </span>
          ))}
        </div>
      </div>

      {/* Footer Info and Apply CTA */}
      <div className="flex items-center justify-between pt-4 border-t border-white/5 text-[10px] font-semibold text-slate-400">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-slate-500" />
          <span>Apply by {job.deadline}</span>
        </div>

        <button
          onClick={() => setApplied(true)}
          disabled={applied}
          className={`px-4 py-2 text-[9px] font-extrabold uppercase tracking-wider transition-all rounded-lg flex items-center gap-1 ${
            applied
              ? "bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald"
              : "bg-slate-900 border border-white/10 hover:border-brand-blue hover:text-white"
          }`}
        >
          {applied ? (
            <>
              <Check className="h-3 w-3" />
              Applied
            </>
          ) : (
            "Quick Apply"
          )}
        </button>
      </div>
    </div>
  );
}
