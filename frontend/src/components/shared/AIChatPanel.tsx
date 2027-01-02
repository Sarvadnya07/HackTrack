"use client";

import { Sparkles, Send, Brain, Bot, User, ArrowRight, RefreshCw, Compass } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { config } from "@/constants/config";
import { chatApi } from "@/services/api";
import type { ChatMessage } from "@/types";

// ─── Local mock responses for dev/offline fallback ────────────

const getMockResponse = (text: string): ChatMessage => {
  let aiText = "";
  let roadmapNodes: string[] = [];
  let actions: { label: string; href: string }[] = [];

  if (text.toLowerCase().includes("ai engineer")) {
    aiText = "To become an AI Engineer in the Pune tech ecosystem, here is your accelerated 2026 roadmap:";
    roadmapNodes = ["1. Advanced Python & PyTorch", "2. VectorDB & LangChain RAG Pipelines", "3. Model Fine-Tuning & Quantization", "4. Compete in Pune AI Buildathons"];
    actions = [{ label: "Explore Pune AI Hackathons", href: "/discover" }];
  } else if (text.toLowerCase().includes("sppu") || text.toLowerCase().includes("placement")) {
    aiText = "Pune campus recruiters at PICT, COEP, and MIT-WPU are prioritizing Full-Stack and High-Performance backend skills. Focus on:";
    roadmapNodes = ["1. Next.js 15 & System Design", "2. PostgreSQL Performance Tuning", "3. Docker & Kubernetes Orchestration"];
    actions = [{ label: "View Active Placement Drives", href: "/internships" }];
  } else if (text.toLowerCase().includes("hackathon") || text.toLowerCase().includes("resume")) {
    aiText = "Participating in hackathons can strengthen your portfolio with concrete shipped projects (demo guidance — live LLM is not connected):";
    actions = [
      { label: "Discover Events", href: "/discover" },
      { label: "Open Saved Events", href: "/dashboard" },
    ];
  } else {
    aiText = `Based on your request "${text}", I recommend optimizing your career trajectory for AI pipelines and advanced web infrastructure:`;
    roadmapNodes = ["Step A: Consolidate Rust/Go Backend Foundations", "Step B: Deploy 3 Production-Grade Monorepos", "Step C: Connect with Guild Partners"];
  }

  return {
    id: (Date.now() + 1).toString(),
    sender: "ai",
    text: aiText,
    roadmapNodes,
    actions,
    timestamp: new Date().toISOString(),
  };
};

const INITIAL_MESSAGE: ChatMessage = {
  id: "1",
  sender: "ai",
  text: "Hello! I am your HackTrack AI Career Coach. I can analyze your resume, detail skill gaps, recommend placement pipelines, and generate career roadmaps for the Pune ecosystem. Try asking one of the topics below or type your career aspirations!",
  timestamp: new Date().toISOString(),
};

export default function AIChatPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const suggestedPrompts = [
    "How do I become an AI engineer?",
    "What should I learn next for SPPU placements?",
    "Which Pune hackathons improve my resume?",
    "Resume audit: show skill gap",
  ];

  // Auto-scroll to newest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = async (text: string) => {
    if (!text.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: "user",
      text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    try {
      let aiMsg: ChatMessage;

      if (config.features.useRealAIChat) {
        // Real API call
        aiMsg = await chatApi.send(text, messages);
      } else {
        // Dev fallback: simulate network latency then return mock
        await new Promise((r) => setTimeout(r, 1100));
        aiMsg = getMockResponse(text);
      }

      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      // On API error, still give a graceful response
      const fallbackMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: "ai",
        text: "I'm currently unavailable — the AI backend is not connected. Please try again later, or check your API configuration.",
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 flex flex-col h-[500px] overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between bg-[#0e1422]">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-brand-indigo to-brand-blue flex items-center justify-center text-white">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white tracking-wider flex items-center gap-1.5 uppercase">
              HackTrack AI Coach
              <span className="rounded border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-amber-300">
                {config.features.useRealAIChat ? "API" : "Demo"}
              </span>
            </h4>
            <p className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider">
              {config.features.useRealAIChat ? "Connected to /api/chat" : "Simulated career guidance"}
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Reset conversation"
          onClick={() => setMessages([INITIAL_MESSAGE])}
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-500 hover:text-white transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 max-w-[85%] ${
              msg.sender === "user" ? "ml-auto flex-row-reverse" : ""
            }`}
          >
            <div className={`h-7 w-7 rounded-full flex-shrink-0 flex items-center justify-center border ${
              msg.sender === "user" 
                ? "bg-slate-900 border-white/10 text-slate-400" 
                : "bg-brand-blue/10 border-brand-blue/20 text-brand-blue"
            }`}>
              {msg.sender === "user" ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
            </div>
            
            <div className={`p-3.5 rounded-2xl text-xs space-y-3 leading-relaxed ${
              msg.sender === "user" 
                ? "bg-brand-indigo/15 border border-brand-indigo/20 text-brand-blue rounded-tr-none font-medium" 
                : "bg-slate-900/60 border border-white/5 text-slate-300 rounded-tl-none font-medium"
            }`}>
              <p>{msg.text}</p>
              
              {/* Roadmap Node Display */}
              {msg.roadmapNodes && msg.roadmapNodes.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/5">
                  <span className="text-[9px] font-extrabold uppercase tracking-widest text-brand-purple flex items-center gap-1.5">
                    <Compass className="h-3.5 w-3.5 animate-spin-slow" /> Generated Roadmap
                  </span>
                  <div className="space-y-1.5 font-mono text-[10px]">
                    {msg.roadmapNodes.map((node, index) => (
                      <div key={index} className="flex items-center gap-2 text-slate-300">
                        <span className="text-brand-blue font-bold">▶</span>
                        <span>{node}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recommended Actions */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1 border-t border-white/5">
                  {msg.actions.map((act, index) => (
                    <a
                      key={index}
                      href={act.href}
                      className="px-3 py-1.5 bg-[#0e1422] border border-white/10 hover:border-brand-blue/30 text-[9px] font-extrabold uppercase tracking-wider text-slate-300 hover:text-white rounded-lg flex items-center gap-1 transition-all"
                    >
                      {act.label}
                      <ArrowRight className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex gap-3 max-w-[85%]">
            <div className="h-7 w-7 rounded-full bg-brand-blue/10 border border-brand-blue/20 text-brand-blue flex items-center justify-center">
              <Bot className="h-3.5 w-3.5 animate-pulse" />
            </div>
            <div className="bg-slate-900/60 border border-white/5 p-3.5 rounded-2xl rounded-tl-none flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="h-1.5 w-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="h-1.5 w-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        )}
        {/* Scroll sentinel */}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Topics List */}
      {messages.length === 1 && (
        <div className="px-4 py-2 bg-[#090f1d] border-t border-white/5 space-y-1.5">
          <span className="text-[8px] font-extrabold uppercase tracking-widest text-slate-500">Quick Topics</span>
          <div className="flex flex-wrap gap-1.5">
            {suggestedPrompts.map((p, index) => (
              <button
                key={index}
                onClick={() => handleSend(p)}
                className="px-2.5 py-1 bg-slate-900 border border-white/5 text-[9px] font-bold text-slate-400 hover:text-white hover:border-brand-blue/20 rounded-lg transition-all"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chat Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(input);
        }}
        className="p-3 bg-[#090f1d] border-t border-white/5 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask AI Coach for roadmaps, skill gaps..."
          className="flex-1 bg-[#121826] border border-white/5 rounded-xl px-4 py-2 text-xs font-semibold text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/30"
        />
        <button
          type="submit"
          aria-label="Send message"
          className="p-2 bg-gradient-to-tr from-brand-indigo to-brand-blue text-white rounded-xl hover:shadow-[0_0_12px_rgba(79,140,255,0.4)] transition-all flex items-center justify-center"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
