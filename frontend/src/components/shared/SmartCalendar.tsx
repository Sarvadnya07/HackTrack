"use client";

import { Calendar as CalendarIcon, Clock, Check, RefreshCw, AlertCircle } from "lucide-react";
import { useState } from "react";

interface ScheduleItem {
  id: string;
  time: string;
  title: string;
  desc: string;
  status: "active" | "completed" | "alert";
}

export default function SmartCalendar() {
  const [synced, setSynced] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const schedule: ScheduleItem[] = [
    { id: "1", time: "09:00 AM", title: "Pune AI Buildathon Kickoff", desc: "Keynote, team matching, and API key distribution", status: "completed" },
    { id: "2", time: "02:00 PM", title: "Resume Pitch Review Session", desc: "AI career coach resume gap mapping and pitch feedback", status: "active" },
    { id: "3", time: "06:30 PM", title: "Hackathon Stage 1 Submission", desc: "Monorepo boundaries and empty architectural planning commit", status: "alert" },
  ];

  const triggerSync = () => {
    setSyncing(true);
    setTimeout(() => {
      setSyncing(false);
      setSynced(true);
    }, 1500);
  };

  return (
    <div className="glass-panel p-6 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-6">
      
      {/* Calendar Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-5 w-5 text-brand-blue" />
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Sync & Planner Intelligence</h4>
            <p className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider">Auto-integrated with SPPU calendars</p>
          </div>
        </div>

        <button
          onClick={triggerSync}
          disabled={syncing}
          className="p-1.5 rounded-lg bg-[#090f1d] border border-white/5 hover:border-brand-blue/30 text-slate-400 hover:text-white flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider transition-all"
        >
          <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin text-brand-blue" : ""}`} />
          {syncing ? "Syncing..." : "Sync Calendar"}
        </button>
      </div>

      {/* Grid Weekly Overview */}
      <div className="grid grid-cols-7 gap-1.5 text-center select-none">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, idx) => {
          const isToday = idx === 2; // Wed
          return (
            <div
              key={day}
              className={`p-2.5 rounded-xl border transition-all ${
                isToday
                  ? "bg-brand-indigo/15 border-brand-indigo/30 text-brand-blue font-bold shadow-[0_0_12px_rgba(139,92,246,0.15)]"
                  : "bg-slate-900/40 border-white/5 text-slate-500 hover:border-white/10 hover:text-slate-300"
              }`}
            >
              <div className="text-[9px] uppercase tracking-wider font-semibold">{day}</div>
              <div className="text-sm font-extrabold mt-1 font-mono">{idx + 25}</div>
              {isToday && (
                <span className="block mx-auto h-1 w-1 bg-brand-blue rounded-full mt-1 animate-pulse" />
              )}
            </div>
          );
        })}
      </div>

      {/* Schedule Items List */}
      <div className="space-y-3">
        <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 block">Today&apos;s Timeline</span>
        
        {schedule.map((item) => (
          <div key={item.id} className="flex gap-4 p-3 bg-slate-900/60 border border-white/5 rounded-xl hover:border-white/10 transition-all items-start">
            <div className="flex items-center gap-1 text-[9px] font-mono text-brand-blue font-bold py-0.5 whitespace-nowrap bg-brand-blue/10 px-2 rounded border border-brand-blue/20">
              <Clock className="h-3 w-3" />
              {item.time}
            </div>

            <div className="space-y-1 flex-1">
              <h5 className="text-xs font-bold text-slate-200">{item.title}</h5>
              <p className="text-[10px] text-slate-400 font-medium leading-relaxed">{item.desc}</p>
            </div>

            {item.status === "completed" ? (
              <span className="h-4.5 w-4.5 rounded-full bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald flex items-center justify-center">
                <Check className="h-3 w-3" />
              </span>
            ) : item.status === "alert" ? (
              <span className="h-4.5 w-4.5 rounded-full bg-red-950/40 border border-red-500/30 text-red-400 flex items-center justify-center animate-pulse">
                <AlertCircle className="h-3 w-3" />
              </span>
            ) : (
              <span className="h-2 w-2 rounded-full bg-brand-blue animate-ping mt-1.5" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
