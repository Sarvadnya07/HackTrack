"use client";

import { Award, CheckCircle2, ChevronRight, Layers, Lock, Sparkles } from "lucide-react";
import { useState } from "react";

interface Milestone {
  id: string;
  title: string;
  sub: string;
  skills: string[];
  status: "completed" | "active" | "locked";
  score: number;
}

export default function CareerRoadmapWidget() {
  const [selectedMilestone, setSelectedMilestone] = useState<string>("2");

  const milestones: Milestone[] = [
    {
      id: "1",
      title: "Foundations (Web Core)",
      sub: "TypeScript, Advanced APIs, Security Best Practices",
      skills: ["React 19 / Next.js 15", "OAuth 2.0 & JWT Security", "TS strict types"],
      status: "completed",
      score: 98,
    },
    {
      id: "2",
      title: "Ecosystem AI Integration",
      sub: "Vector Embeddings, RAG Architectures, Local Model Inference",
      skills: ["OpenAI & Gemini API integration", "PGVector & Pinecone database", "Semantic Search engineering"],
      status: "active",
      score: 74,
    },
    {
      id: "3",
      title: "Distributed Pipeline Architecture",
      sub: "Message Brokers, Scalable Scrapers, Event Streaming",
      skills: ["Apache Kafka Consumers", "Distributed Queue workers (Celery)", "Kubernetes horizontal scaling"],
      status: "locked",
      score: 0,
    },
  ];

  return (
    <div className="glass-panel p-6 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-6">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="space-y-1">
          <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500">Trajectory Mapping</span>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">AI Skill Horizon Roadmap</h4>
        </div>
        <div className="flex items-center gap-1.5 text-[9px] font-bold text-brand-purple bg-brand-purple/10 border border-brand-purple/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider animate-pulse-slow">
          <Sparkles className="h-3.5 w-3.5" /> Orbit Optimized
        </div>
      </div>

      {/* Progress Timeline Graphic */}
      <div className="relative pl-6 space-y-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-white/5">
        {milestones.map((m) => {
          const isSelected = selectedMilestone === m.id;
          return (
            <div
              key={m.id}
              onClick={() => m.status !== "locked" && setSelectedMilestone(m.id)}
              className={`relative cursor-pointer transition-all duration-300 ${
                m.status === "locked" ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              {/* Timeline Indicator dot */}
              <div className={`absolute -left-[20px] top-1.5 h-3 w-3 rounded-full border-2 flex items-center justify-center transition-all ${
                m.status === "completed"
                  ? "bg-brand-emerald border-brand-emerald shadow-[0_0_8px_rgba(34,197,94,0.4)]"
                  : m.status === "active"
                  ? "bg-[#0b1020] border-brand-blue shadow-[0_0_8px_rgba(79,140,255,0.4)]"
                  : "bg-slate-900 border-white/10"
              }`}>
                {m.status === "active" && (
                  <span className="h-1 w-1 bg-brand-blue rounded-full animate-ping" />
                )}
              </div>

              {/* Box Details */}
              <div className={`p-4 rounded-xl border transition-all ${
                isSelected 
                  ? "bg-brand-indigo/10 border-brand-indigo/30 shadow-[0_0_15px_rgba(139,92,246,0.1)]" 
                  : "bg-slate-900/40 border-white/5 hover:border-white/10"
              }`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h5 className={`text-xs font-bold transition-colors ${
                      isSelected ? "text-brand-blue" : "text-slate-200"
                    }`}>
                      {m.title}
                    </h5>
                    <p className="text-[10px] text-slate-400 font-medium leading-relaxed">{m.sub}</p>
                  </div>
                  {m.status === "locked" ? (
                    <Lock className="h-4 w-4 text-slate-600 flex-shrink-0" />
                  ) : m.status === "completed" ? (
                    <CheckCircle2 className="h-4 w-4 text-brand-emerald flex-shrink-0" />
                  ) : (
                    <Award className="h-4 w-4 text-brand-purple flex-shrink-0 animate-bounce" />
                  )}
                </div>

                {/* Sub Skill Grid when Selected */}
                {isSelected && (
                  <div className="mt-4 pt-3 border-t border-white/5 space-y-2">
                    <div className="flex justify-between text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                      <span>Prerequisites & Target Tech</span>
                      <span className="text-brand-blue">Compat score: {m.score}%</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {m.skills.map((skill, index) => (
                        <span
                          key={index}
                          className="px-2.5 py-1 bg-[#090f1d] border border-white/5 text-[9px] font-mono text-slate-300 rounded"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
