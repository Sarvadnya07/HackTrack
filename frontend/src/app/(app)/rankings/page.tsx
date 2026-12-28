"use client";

import Link from "next/link";
import { Share2, Plus, CheckCircle, Info } from "lucide-react";
import { useState } from "react";

export default function Rankings() {
  const [showSharePopover, setShowSharePopover] = useState(false);
  const [showPostModal, setShowPostModal] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postsList, setPostsList] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const stats = [
    { label: "Active Teams", val: "142", trend: "+12 this week", trendColor: "text-brand-emerald" },
    { label: "Global Rank", val: "#04", trend: "Top 1% Nationwide", trendColor: "text-brand-purple" },
    { label: "Lines Committed", val: "2.4M", trend: "In last 30 days", trendColor: "text-brand-emerald" },
    { label: "Hackathons", val: "8", trend: "Active this month", trendColor: "text-slate-500" }
  ];

  const handleShare = () => {
    setShowSharePopover(!showSharePopover);
    if (!showSharePopover) {
      setToastMessage("Link copied to clipboard!");
      setTimeout(() => setToastMessage(null), 2000);
    }
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (postTitle.trim() === "") return;

    setPostsList([postTitle, ...postsList]);
    setPostTitle("");
    setShowPostModal(false);
    
    setToastMessage("Eco-post successfully created!");
    setTimeout(() => setToastMessage(null), 2500);
  };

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
              Live backend data for college rankings and hub posts is not yet connected. Changes made here are session-only sample previews.
            </p>
          </div>
          <Link
            href="/submit"
            className="shrink-0 self-start sm:self-center text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 transition-colors"
          >
            Submit event
          </Link>
        </div>
        
        {/* Top Header Breadcrumb */}
        <section className="border-b border-white/5 pb-4">
          <h2 className="text-2xl font-bold tracking-tight text-white">College Hub</h2>
          <p className="text-xs font-semibold text-slate-400 tracking-wide mt-1">
            Pune regional standings, leaderboards, and collaborative tech ecosystem analytics.
          </p>
        </section>

        {/* Major Banner Frame with code screen overlay */}
        <div className="relative rounded-2xl border border-white/5 bg-[#090e1a] overflow-hidden py-16 px-8 shadow-xl">
          
          {/* Server rack graphic background representation */}
          <div className="absolute inset-0 opacity-[0.05] pointer-events-none select-none font-mono text-[9px] overflow-hidden flex justify-around p-4 leading-normal">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div>[SERVER RACK 0{i + 1} CORE INTEL]</div>
                <div>STATE: DEPLOYED // ONLINE</div>
                <div>UPLINK TRAFFIC: STABLE</div>
                <div>DENSITY METERS: 94%</div>
                <div>BANDWIDTH CAPACITY: 10GBPS</div>
              </div>
            ))}
          </div>

          {/* Glowing gradient backdrops */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[200px] bg-gradient-to-r from-brand-indigo/10 via-brand-purple/10 to-brand-blue/10 blur-[90px] pointer-events-none" />

          {/* Banner content */}
          <div className="relative space-y-6 max-w-3xl">
            
            <div className="flex flex-wrap gap-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-brand-blue/10 border border-brand-blue/20 text-brand-blue rounded">
                PUNE REGION
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-brand-purple/10 border border-brand-purple/20 text-brand-purple rounded">
                TIER 1
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-none">
              College of Engineering Pune
            </h1>

            <p className="text-slate-400 text-sm md:text-base font-normal leading-relaxed">
              The nexus of deep tech innovation. Track active teams, upcoming hackathons, and global leaderboard standings.
            </p>

            {/* Banner bottom actions row */}
            <div className="flex items-center gap-3 pt-4 border-t border-white/5">
              <button
                onClick={() => setShowPostModal(true)}
                className="inline-flex items-center gap-1.5 px-4.5 py-2.5 bg-gradient-to-r from-brand-indigo to-brand-blue hover:opacity-90 text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-md shadow-brand-indigo/15"
              >
                <Plus className="h-4 w-4" />
                Create Post
              </button>

              <div className="relative">
                <button
                  onClick={handleShare}
                  className="p-2.5 rounded-xl bg-slate-900 border border-white/5 text-slate-400 hover:text-white transition-all flex items-center justify-center hover:bg-[#131b34]"
                >
                  <Share2 className="h-4 w-4" />
                </button>

                {/* Popover */}
                {showSharePopover && (
                  <div className="absolute top-12 left-0 z-30 bg-[#090f1d] border border-white/5 rounded-xl p-3 shadow-xl w-40 text-center text-[10px] font-bold uppercase tracking-wide text-slate-300">
                    Links Synced!
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>

        {/* Ticking Statistics Row */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((st, idx) => (
            <div
              key={idx}
              className="glass-panel rounded-2xl p-6 border border-white/5 hover:border-brand-blue/20 transition-all space-y-2 relative overflow-hidden bg-gradient-to-b from-[#0c1328] to-[#070a13]"
            >
              <div className="absolute top-0 right-0 w-16 h-16 bg-brand-blue/5 blur-xl pointer-events-none rounded-full" />
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 block">
                {st.label}
              </span>
              <div className="text-3xl font-mono font-extrabold text-white">
                {st.val}
              </div>
              <span className={`text-[10px] font-bold tracking-wide block ${st.trendColor}`}>
                {st.trend}
              </span>
            </div>
          ))}
        </section>

        {/* Custom posts grid simulation */}
        {postsList.length > 0 && (
          <section className="space-y-4 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-2">
              Recent Hub Posts
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {postsList.map((post, idx) => (
                <div key={idx} className="glass-panel rounded-2xl p-5 border border-white/5 hover:border-brand-blue/15 transition-all space-y-3 flex items-center justify-between gap-4 group">
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold tracking-widest uppercase px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                      Hub Update
                    </span>
                    <h4 className="font-bold text-slate-200 text-xs tracking-wide leading-relaxed group-hover:text-brand-blue transition-colors">
                      {post}
                    </h4>
                  </div>
                  <CheckCircle className="h-5 w-5 text-brand-emerald flex-shrink-0" />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Modal for creating posts */}
        {showPostModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleCreatePost} className="w-full max-w-md glass-panel rounded-2xl border border-white/10 p-6 space-y-5 bg-[#090f1d] shadow-2xl relative">
              <div className="space-y-1 border-b border-white/5 pb-3">
                <h3 className="text-base font-bold text-white tracking-wide">Publish Hub Update</h3>
                <p className="text-[10px] text-slate-500 font-medium">Broadcast tech updates, hackathon announcements, or team signups.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block">
                  Announcement Details
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter details (e.g. COEP team recruited for KubeCon!)"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-200 focus:outline-none focus:border-brand-blue/30 text-xs font-semibold"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="px-4 py-2 bg-slate-900 border border-white/5 text-slate-400 hover:text-white text-xs font-bold uppercase tracking-wider rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-brand-indigo to-brand-blue text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-md shadow-brand-indigo/15"
                >
                  Publish
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Simulated Toast Notification popup */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald text-xs font-bold uppercase tracking-wider shadow-lg shadow-brand-emerald/5 flex items-center gap-2 animate-bounce">
            <CheckCircle className="h-4.5 w-4.5" />
            {toastMessage}
          </div>
        )}

      </div>
    </>
  );
}
