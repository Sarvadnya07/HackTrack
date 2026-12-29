"use client";

import { Image, Code, Calendar, MessageSquare, ThumbsUp, Share2, Plus, Sparkles, CheckCircle2 } from "lucide-react";
import { useState } from "react";

interface PostItem {
  id: string;
  avatar: string;
  name: string;
  role: string;
  timeLabel: string;
  content: string;
  codeBlock?: string;
  tags?: string[];
  likes: number;
  comments: number;
  isLiked?: boolean;
}

export default function CommunityFeed() {
  const [postText, setPostText] = useState("");
  const [feedPosts, setFeedPosts] = useState<PostItem[]>([
    {
      id: "post-1",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80",
      name: "Sarah Jenkins",
      role: "Senior ML Engineer",
      timeLabel: "2h ago",
      content: "Looking for a frontend specialist (React/Three.js) to join our team for the upcoming Global AI Hackathon. We're building a 3D visualization tool for neural networks. DM if interested!",
      tags: ["#Recruitment", "#GlobalAIHack"],
      likes: 24,
      comments: 5,
    },
    {
      id: "post-2",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80",
      name: "David Chen",
      role: "Full Stack Dev",
      timeLabel: "5h ago",
      content: "Finally cracked the optimization issue we were having with the WebGL renderer. Managed to push framerates from 24fps to a solid 60fps on mobile devices. Here's a quick look at the core loop adjustment:",
      codeBlock: `function renderLoop(time) {
  requestAnimationFrame(renderLoop);
  // Optimized culling
  scene.updateMatrixWorld();
  renderer.render(scene, camera);
}`,
      likes: 112,
      comments: 18,
    }
  ]);

  // Communities Join state
  const [web3CoreJoined, setWeb3CoreJoined] = useState(false);
  const [rustaceansJoined, setRustaceansJoined] = useState(false);

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (postText.trim() === "") return;

    const newPost: PostItem = {
      id: `post-${Date.now()}`,
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80",
      name: "Alex Chen", // Logged in user profile
      role: "Senior ML Engineer (You)",
      timeLabel: "Just now",
      content: postText,
      likes: 0,
      comments: 0
    };

    setFeedPosts([newPost, ...feedPosts]);
    setPostText("");
  };

  const toggleLike = (id: string) => {
    setFeedPosts(feedPosts.map((post) => {
      if (post.id === id) {
        return {
          ...post,
          likes: post.isLiked ? post.likes - 1 : post.likes + 1,
          isLiked: !post.isLiked
        };
      }
      return post;
    }));
  };

  return (
    <>
      <div className="space-y-6 max-w-6xl">
        <div role="note" className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <strong>Preview — Local Demo Feed:</strong> Sample posts and interactions on this page are stored in local component state only and are not persisted to PostgreSQL.
        </div>
        
        {/* Main Feed split grid layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: Main Post Creator & Feed List */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Post publisher block */}
            <form onSubmit={handlePost} className="glass-panel rounded-2xl p-5 border border-white/5 bg-[#090f1d]/40 space-y-4">
              
              <div className="flex items-start gap-3">
                <img
                  src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80"
                  alt="My Avatar"
                  className="h-8 w-8 rounded-full object-cover flex-shrink-0 border border-brand-blue/30"
                />
                <textarea
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  placeholder="Share an update, recruit for a team..."
                  className="flex-1 min-h-[70px] bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none resize-none text-xs font-semibold leading-relaxed"
                />
              </div>

              {/* Publisher Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-white/5">
                <div className="flex items-center gap-4 text-slate-500">
                  <button type="button" className="hover:text-brand-blue transition-colors flex items-center gap-1.5 text-xs font-semibold">
                    <Image className="h-4.5 w-4.5" />
                  </button>
                  <button type="button" className="hover:text-brand-blue transition-colors flex items-center gap-1.5 text-xs font-semibold">
                    <Code className="h-4.5 w-4.5" />
                  </button>
                  <button type="button" className="hover:text-brand-blue transition-colors flex items-center gap-1.5 text-xs font-semibold">
                    <Calendar className="h-4.5 w-4.5" />
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={postText.trim() === ""}
                  className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-brand-indigo to-brand-blue hover:opacity-90 disabled:opacity-30 rounded-xl shadow-md transition-all shadow-brand-indigo/15"
                >
                  Post
                </button>
              </div>

            </form>

            {/* Scrolling Feed list */}
            <div className="space-y-6">
              {feedPosts.map((post) => (
                <div
                  key={post.id}
                  className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4 hover:border-slate-800 transition-colors"
                >
                  
                  {/* Header post user details */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <img
                        src={post.avatar}
                        alt={post.name}
                        className="h-10 w-10 rounded-full object-cover border border-white/5"
                      />
                      <div className="space-y-0.5">
                        <h4 className="text-sm font-bold text-slate-100 tracking-wide">{post.name}</h4>
                        <p className="text-[10px] text-brand-blue font-semibold uppercase">{post.role}</p>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500 font-semibold">{post.timeLabel}</span>
                  </div>

                  {/* Body Content */}
                  <div className="space-y-3">
                    <p className="text-xs text-slate-300 font-normal leading-relaxed">
                      {post.content}
                    </p>

                    {/* Optional hashtags links */}
                    {post.tags && post.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 text-[10px] font-semibold text-brand-blue">
                        {post.tags.map((tag) => (
                          <span key={tag} className="hover:underline cursor-pointer">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Optional interactive code block frame */}
                    {post.codeBlock && (
                      <div className="rounded-xl border border-white/5 bg-[#04060c] p-4 font-mono text-[10px] text-slate-300 overflow-x-auto relative shadow-inner">
                        <div className="absolute top-3 right-3 text-[8px] font-bold text-slate-600 uppercase">
                          javascript
                        </div>
                        <pre className="leading-relaxed whitespace-pre">{post.codeBlock}</pre>
                      </div>
                    )}
                  </div>

                  {/* Likes/Comments actions panel */}
                  <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs text-slate-500 font-semibold select-none">
                    
                    <button
                      onClick={() => toggleLike(post.id)}
                      className={`flex items-center gap-2 transition-all ${
                        post.isLiked ? "text-brand-blue" : "hover:text-slate-300"
                      }`}
                    >
                      <ThumbsUp className={`h-4 w-4 ${post.isLiked ? "fill-brand-blue/10" : ""}`} />
                      <span>{post.likes}</span>
                    </button>

                    <button className="flex items-center gap-2 hover:text-slate-300 transition-colors">
                      <MessageSquare className="h-4 w-4" />
                      <span>{post.comments}</span>
                    </button>

                    <button className="flex items-center gap-2 hover:text-slate-300 transition-colors">
                      <Share2 className="h-4 w-4" />
                    </button>

                  </div>

                </div>
              ))}
            </div>

          </div>

          {/* RIGHT COLUMN: Trending groups & Local events */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Trending Communities widget */}
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block border-b border-white/5 pb-2.5">
                Trending Communities
              </span>

              <div className="space-y-4 pt-1">
                
                {/* Item A */}
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <h5 className="text-xs font-bold text-slate-200">Web3 Core</h5>
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                      12.4k members
                    </span>
                  </div>

                  <button
                    onClick={() => setWeb3CoreJoined(!web3CoreJoined)}
                    className={`px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wider rounded-lg border transition-all ${
                      web3CoreJoined
                        ? "bg-brand-emerald/10 border-brand-emerald/20 text-brand-emerald"
                        : "bg-slate-900 border-white/5 text-slate-300 hover:text-white"
                    }`}
                  >
                    {web3CoreJoined ? (
                      <span className="flex items-center gap-0.5">
                        <CheckCircle2 className="h-3 w-3" />
                        Joined
                      </span>
                    ) : (
                      "Join"
                    )}
                  </button>
                </div>

                {/* Item B */}
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <h5 className="text-xs font-bold text-slate-200">Rustaceans</h5>
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                      8.2k members
                    </span>
                  </div>

                  <button
                    onClick={() => setRustaceansJoined(!rustaceansJoined)}
                    className={`px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wider rounded-lg border transition-all ${
                      rustaceansJoined
                        ? "bg-brand-emerald/10 border-brand-emerald/20 text-brand-emerald"
                        : "bg-slate-900 border-white/5 text-slate-300 hover:text-white"
                    }`}
                  >
                    {rustaceansJoined ? (
                      <span className="flex items-center gap-0.5">
                        <CheckCircle2 className="h-3 w-3" />
                        Joined
                      </span>
                    ) : (
                      "Join"
                    )}
                  </button>
                </div>

              </div>

            </div>

            {/* Pune Guild Chapters & College Hubs (Contextual Guilds placement) */}
            <div className="glass-panel rounded-2xl p-5 border border-white/5 space-y-4">
              
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 block border-b border-white/5 pb-2.5">
                Pune College Hubs & Guilds
              </span>

              <div className="space-y-3">
                {[
                  { name: "Pune AI Research Guild", members: "2.4k members", icon: "🧠", active: "140 active" },
                  { name: "COEP Systems & Rust", members: "1.1k members", icon: "⚙️", active: "65 active" },
                  { name: "MIT-WPU Web3 Chapter", members: "840 members", icon: "💎", active: "42 active" },
                  { name: "PICT Code Odyssey", members: "920 members", icon: "🚀", active: "55 active" },
                ].map((guild, idx) => (
                  <div key={idx} className="p-3 bg-[#090e19] border border-white/5 rounded-xl flex items-center justify-between gap-3 group hover:border-brand-blue/20 transition-all">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg">{guild.icon}</span>
                      <div className="min-w-0">
                        <h5 className="text-xs font-bold text-slate-200 truncate group-hover:text-brand-blue transition-colors">{guild.name}</h5>
                        <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider block">{guild.members}</span>
                      </div>
                    </div>
                    <span className="text-[8px] font-bold text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-1.5 py-0.5 rounded flex-shrink-0 animate-pulse">
                      {guild.active}
                    </span>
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
