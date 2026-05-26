"use client";

import { Award, CheckSquare, Edit, ListTodo, Plus, Award as AwardIcon, CheckCircle } from "lucide-react";
import { useState } from "react";

interface Todo {
  id: string;
  text: string;
  done: boolean;
}

export default function ProductivityWidget() {
  const [todos, setTodos] = useState<Todo[]>([
    { id: "1", text: "Submit final pipeline structure models", done: true },
    { id: "2", text: "Initialize Pune student developer profiles", done: true },
    { id: "3", text: "Integrate vector recommenders API", done: false },
    { id: "4", text: "Format dashboard maps for mobile display", done: false },
  ]);

  const [input, setInput] = useState("");

  const toggleTodo = (id: string) => {
    setTodos(todos.map(t => t.id === id ? { ...t, done: !t.done } : t));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const newTodo: Todo = {
      id: Date.now().toString(),
      text: input,
      done: false,
    };
    setTodos([...todos, newTodo]);
    setInput("");
  };

  const doneCount = todos.filter(t => t.done).length;
  const progressPercent = Math.round((doneCount / todos.length) * 100);

  return (
    <div className="glass-panel p-5 rounded-2xl bg-gradient-to-br from-[#121826] to-[#0c1020] border border-white/5 space-y-4">
      {/* Header and progress */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="space-y-1">
          <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500">Task Velocity</span>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">AI Productivity Workspace</h4>
        </div>
        <div className="text-right">
          <div className="text-xs font-mono font-bold text-brand-blue">{progressPercent}% done</div>
          <span className="text-[7px] font-extrabold text-slate-500 uppercase tracking-widest block">Completion</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-brand-indigo to-brand-blue rounded-full transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Todos list */}
      <div className="space-y-2">
        {todos.map((t) => (
          <div
            key={t.id}
            onClick={() => toggleTodo(t.id)}
            className="flex items-center gap-3 p-2.5 bg-slate-900/60 border border-white/5 hover:border-white/10 rounded-xl cursor-pointer select-none transition-all group"
          >
            <div className={`h-4.5 w-4.5 rounded border flex items-center justify-center transition-all ${
              t.done 
                ? "bg-brand-blue border-brand-blue text-white" 
                : "border-slate-700 text-transparent group-hover:border-slate-500"
            }`}>
              <CheckCircle className="h-3 w-3" />
            </div>
            <span className={`text-xs font-semibold leading-relaxed transition-all ${
              t.done ? "text-slate-500 line-through font-normal" : "text-slate-300"
            }`}>
              {t.text}
            </span>
          </div>
        ))}
      </div>

      {/* Quick Input form */}
      <form onSubmit={handleAdd} className="flex gap-2 pt-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Quick add planning task..."
          className="flex-1 bg-[#121826] border border-white/5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/30"
        />
        <button
          type="submit"
          className="px-3 bg-brand-blue hover:bg-brand-blue/90 text-white rounded-xl flex items-center justify-center transition-colors"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
