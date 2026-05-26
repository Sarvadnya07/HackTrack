"use client";

import { Activity, Users, Flame, Heart, Share2, MessageSquare, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import type { ActivityItem } from "@/types";

interface LiveActivityCardProps {
  activity: ActivityItem;
}

export default function LiveActivityCard({ activity }: LiveActivityCardProps) {
  const [likes, setLikes] = useState(activity.reactions);
  const [hasLiked, setHasLiked] = useState(false);

  const handleLike = () => {
    if (hasLiked) {
      setLikes(likes - 1);
      setHasLiked(false);
    } else {
      setLikes(likes + 1);
      setHasLiked(true);
    }
  };

  return (
    <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 hover:border-brand-blue/20 transition-all duration-300 relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-24 h-24 bg-brand-blue/5 blur-xl pointer-events-none rounded-full" />
      
      {/* Pulse Status */}
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand-blue animate-pulse shadow-[0_0_8px_rgba(79,140,255,0.8)]" />
          <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500">Live Update</span>
        </div>
        <span className="text-[9px] font-mono text-slate-500">{activity.time}</span>
      </div>

      {/* Main Details */}
      <div className="flex items-start gap-3">
        <img
          src={activity.avatar ?? "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80"}
          alt={activity.user}
          className="h-9 w-9 rounded-full border border-white/10 object-cover"
        />
        <div className="space-y-1 flex-1">
          <div className="text-xs font-semibold text-slate-200">
            <span className="text-white font-bold">{activity.user}</span>{" "}
            <span className="text-slate-400">{activity.action}</span>{" "}
            <span className="text-brand-blue font-bold hover:underline cursor-pointer flex-inline items-center gap-0.5">
              {activity.target}
              <ArrowUpRight className="h-3 w-3 inline ml-0.5 opacity-0 group-hover:opacity-100 transition-opacity" />
            </span>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 pt-1.5">
            <span className="text-[8px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded bg-brand-purple/10 border border-brand-purple/20 text-brand-purple">
              {activity.category}
            </span>
            <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400">
              <Users className="h-3.5 w-3.5 text-slate-500" />
              <span>{activity.participantsCount} competing</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactions */}
      <div className="flex items-center justify-between border-t border-white/5 mt-4 pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
        <button
          onClick={handleLike}
          className={`flex items-center gap-1.5 transition-colors hover:text-brand-pink ${
            hasLiked ? "text-brand-pink" : ""
          }`}
        >
          <Heart className={`h-4 w-4 ${hasLiked ? "fill-brand-pink" : ""}`} />
          <span>{likes}</span>
        </button>
        
        <div className="flex items-center gap-4">
          <button className="flex items-center gap-1.5 hover:text-white transition-colors">
            <MessageSquare className="h-4 w-4" />
            <span>Chat</span>
          </button>
          
          <button className="hover:text-white transition-colors">
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
