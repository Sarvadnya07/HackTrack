"use client";

import { Check, Edit, Plus, Trash, Users, Link as LinkIcon, MessageSquare, AlertCircle } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Task {
  id: string;
  title: string;
  assignee: string;
  status: "todo" | "in-progress" | "done";
  priority: "low" | "medium" | "high";
  commentsCount: number;
}

// ─── Framer Motion variants ────────────────────────────────────

const cardVariants = {
  hidden: { opacity: 0, y: 12, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    transition: { duration: 0.18, ease: "easeIn" as const },
  },
};

const formVariants = {
  hidden: { opacity: 0, height: 0, overflow: "hidden" },
  visible: { opacity: 1, height: "auto", overflow: "visible", transition: { duration: 0.25 } },
  exit: { opacity: 0, height: 0, overflow: "hidden", transition: { duration: 0.18 } },
};

export default function CollaborationBoard() {
  const [tasks, setTasks] = useState<Task[]>([
    { id: "1", title: "Setup Next.js 15 Monorepo architecture", assignee: "Alex Chen", status: "done", priority: "high", commentsCount: 5 },
    { id: "2", title: "Train recommender dataset on Pune events", assignee: "Sam D.", status: "in-progress", priority: "medium", commentsCount: 2 },
    { id: "3", title: "Integrate vector search indices", assignee: "Alex Chen", status: "todo", priority: "high", commentsCount: 0 },
    { id: "4", title: "Scrape SPPU & MIT-WPU calendars", assignee: "Pratik P.", status: "todo", priority: "low", commentsCount: 1 },
  ]);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const moveTask = (id: string, newStatus: "todo" | "in-progress" | "done") => {
    setTasks(tasks.map(t => t.id === id ? { ...t, status: newStatus } : t));
  };

  const deleteTask = (id: string) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const newTask: Task = {
      id: Date.now().toString(),
      title: newTaskTitle,
      assignee: "Alex Chen",
      status: "todo",
      priority: "medium",
      commentsCount: 0
    };
    setTasks([...tasks, newTask]);
    setNewTaskTitle("");
    setShowAddForm(false);
  };

  const columns = [
    { id: "todo" as const, name: "To Do", color: "text-slate-400", accent: "bg-slate-800/50" },
    { id: "in-progress" as const, name: "In Progress", color: "text-brand-purple", accent: "bg-brand-purple/10" },
    { id: "done" as const, name: "Completed", color: "text-brand-emerald", accent: "bg-brand-emerald/10" }
  ];

  return (
    <div className="glass-panel p-6 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-6">
      
      {/* Board Header info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
              Active Project Workspace
            </span>
            <span className="text-[9px] font-bold text-slate-500 uppercase">HACKATHON PIPELINE</span>
          </div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">Pune Tech Nexus Collab Hub</h4>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            <img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80" alt="Avatar" className="h-6 w-6 rounded-full border border-[#0b1020]" />
            <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80" alt="Avatar" className="h-6 w-6 rounded-full border border-[#0b1020]" />
            <div className="h-6 w-6 rounded-full bg-slate-900 border border-[#0b1020] flex items-center justify-center text-[9px] text-slate-400 font-bold font-mono">+2</div>
          </div>
          <button 
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-3 py-1.5 bg-brand-blue hover:bg-brand-blue/90 text-[10px] font-bold uppercase tracking-wider text-white rounded-lg flex items-center gap-1.5 transition-all"
          >
            <Plus className="h-3.5 w-3.5" /> Task
          </button>
        </div>
      </div>

      {/* Add Task Form — animated */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            variants={formVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <form onSubmit={addTask} className="bg-slate-900/60 border border-white/5 p-4 rounded-xl space-y-3">
              <input
                type="text"
                placeholder="Enter task name..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                autoFocus
                className="w-full bg-[#121826] border border-white/5 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/30"
              />
              <div className="flex gap-2 justify-end">
                <button 
                  type="button" 
                  onClick={() => setShowAddForm(false)} 
                  className="px-3 py-1 bg-slate-800 text-slate-400 rounded text-[9px] uppercase tracking-wider font-bold hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-3 py-1 bg-brand-blue text-white rounded text-[9px] uppercase tracking-wider font-bold hover:bg-brand-blue/80 transition-colors"
                >
                  Add Task
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kanban Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {columns.map((col) => {
          const colTasks = tasks.filter(t => t.status === col.id);
          return (
            <div key={col.id} className="bg-[#090f1d]/50 rounded-xl p-4 border border-white/5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${col.color}`}>
                  {col.name}
                </span>
                <span className={`text-[9px] font-mono px-2 py-0.5 ${col.accent} border border-white/5 text-slate-400 rounded-full`}>
                  {colTasks.length}
                </span>
              </div>

              {/* Tasks mapping with AnimatePresence for smooth add/remove */}
              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {colTasks.map((t) => (
                    <motion.div
                      key={t.id}
                      variants={cardVariants}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      layout
                      className="bg-[#121826] border border-white/5 hover:border-brand-blue/20 p-3.5 rounded-xl space-y-3 transition-colors relative group cursor-default"
                    >
                      <div className="text-[11px] font-semibold text-slate-200 leading-relaxed pr-14">
                        {t.title}
                      </div>

                      <div className="flex items-center justify-between pt-1 text-[9px] font-bold text-slate-500 border-t border-white/5">
                        <div className="flex items-center gap-1">
                          <Users className="h-3 w-3 text-slate-500" />
                          <span>{t.assignee}</span>
                        </div>
                        
                        <span className={`text-[8px] font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded ${
                          t.priority === "high" 
                            ? "bg-red-950/40 text-red-400 border border-red-500/20" 
                            : t.priority === "medium"
                            ? "bg-amber-950/40 text-amber-400 border border-amber-500/20"
                            : "bg-slate-900 text-slate-500 border border-white/5"
                        }`}>
                          {t.priority}
                        </span>
                      </div>

                      {/* Move controls shown on hover */}
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-0.5 bg-[#0c1020] p-0.5 rounded-lg border border-white/5">
                        {col.id !== "todo" && (
                          <button 
                            onClick={() => moveTask(t.id, col.id === "done" ? "in-progress" : "todo")}
                            className="p-1 hover:text-brand-blue text-slate-500 transition-colors text-xs"
                            title="Move back"
                          >
                            ◀
                          </button>
                        )}
                        {col.id !== "done" && (
                          <button 
                            onClick={() => moveTask(t.id, col.id === "todo" ? "in-progress" : "done")}
                            className="p-1 hover:text-brand-emerald text-slate-500 transition-colors text-xs"
                            title="Move forward"
                          >
                            ▶
                          </button>
                        )}
                        <button 
                          onClick={() => deleteTask(t.id)}
                          className="p-1 hover:text-red-400 text-slate-600 transition-colors"
                          title="Delete task"
                        >
                          <Trash className="h-3 w-3" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {colTasks.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center py-6 text-[10px] text-slate-700 font-semibold uppercase tracking-wider border border-dashed border-white/5 rounded-xl"
                  >
                    Drop tasks here
                  </motion.div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
