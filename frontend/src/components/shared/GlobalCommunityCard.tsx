"use client";

import { Users, Sparkles, MessageSquare, Compass, ArrowRight } from "lucide-react";
import { useState } from "react";

interface Guild {
  name: string;
  avatar: string;
  description: string;
  membersCount: number;
  activeCount: number;
  interest: string;
  region: string;
  pinnedTopic: string;
}

interface GlobalCommunityCardProps {
  guild: Guild;
}

export default function GlobalCommunityCard({ guild }: GlobalCommunityCardProps) {
  const [joined, setJoined] = useState(false);
  const [members, setMembers] = useState(guild.membersCount);

  const handleJoin = () => {
    if (joined) {
      setMembers(members - 1);
      setJoined(false);
    } else {
      setMembers(members + 1);
      setJoined(true);
    }
  };

  return (
    <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4 hover:border-brand-blue/20 transition-all duration-300 relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-24 h-24 bg-brand-blue/5 blur-xl pointer-events-none rounded-full" />
      
      {/* Header Info */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center font-extrabold text-white text-base select-none">
            {guild.avatar}
          </div>
          <div>
            <h4 className="text-sm font-bold text-white tracking-tight leading-tight group-hover:text-brand-blue transition-colors">
              {guild.name}
            </h4>
            <span className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider">{guild.region} • {guild.interest}</span>
          </div>
        </div>

        <button
          onClick={handleJoin}
          className={`px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wider transition-all rounded-lg ${
            joined
              ? "bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald"
              : "bg-slate-900 border border-white/10 hover:border-brand-blue hover:text-white"
          }`}
        >
          {joined ? "Joined" : "Join Guild"}
        </button>
      </div>

      <p className="text-xs text-slate-400 font-medium leading-relaxed">
        {guild.description}
      </p>

      {/* Member Counts & Pulse */}
      <div className="flex items-center gap-4 text-[10px] font-bold text-slate-500 border-t border-white/5 pt-3">
        <div className="flex items-center gap-1">
          <Users className="h-4 w-4 text-slate-500" />
          <span>{members.toLocaleString()} Devs</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-emerald shadow-[0_0_8px_rgba(34,197,94,0.8)] animate-pulse" />
          <span>{guild.activeCount} Online</span>
        </div>
      </div>

      {/* Pinned Discussion block */}
      <div className="p-3 bg-[#090f1d] border border-white/5 rounded-xl space-y-1.5">
        <span className="text-[8px] font-extrabold uppercase tracking-widest text-brand-purple flex items-center gap-1">
          <Sparkles className="h-3 w-3 animate-pulse" /> Pinned Guild Debate
        </span>
        <p className="text-[10px] text-slate-300 font-semibold leading-relaxed hover:underline cursor-pointer flex items-center justify-between gap-2">
          &quot;{guild.pinnedTopic}&quot;
          <ArrowRight className="h-3.5 w-3.5 text-slate-500 flex-shrink-0" />
        </p>
      </div>
    </div>
  );
}
