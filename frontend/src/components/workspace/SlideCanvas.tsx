import { PenTool, Share2, Play, Sparkles, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface SlideData {
  id: number;
  title: string;
  canvasTitle: string;
  canvasBold: string;
  canvasHighlight: string;
  canvasEnd: string;
  speakerNotes: string;
}

export function SlideCanvas({ slide }: { slide: SlideData | null }) {
  if (!slide) return <div className="flex-1 p-6 text-white">No slide selected</div>;

  return (
    <main className="flex-1 bg-[#04060c] p-6 overflow-y-auto flex flex-col gap-6">
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            Project Deck <PenTool className="h-3.5 w-3.5 text-slate-500" />
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="bg-[#090f1d] border-white/5 text-slate-300">
            <Share2 className="h-3.5 w-3.5 mr-2" /> Export
          </Button>
          <Button size="sm" className="bg-gradient-to-r from-brand-indigo to-brand-blue text-white">
            <Sparkles className="h-3.5 w-3.5 mr-2" /> AI Refine
          </Button>
        </div>
      </div>

      <div className="w-full aspect-[16/9] bg-[#090f1d] border border-white/5 rounded-2xl shadow-xl flex flex-col justify-center items-center p-8 relative">
        <div className="max-w-2xl text-center space-y-4">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-brand-blue bg-brand-blue/10 px-3 py-1 rounded-full">
            {slide.canvasTitle}
          </span>
          <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight text-white leading-tight">
            {slide.canvasBold}{" "}
            <span className="text-brand-purple">{slide.canvasHighlight}</span>{" "}
            {slide.canvasEnd}
          </h1>
        </div>
      </div>

      <div className="bg-[#090f1d] border border-white/5 rounded-2xl p-5 space-y-3">
        <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Bot className="h-4.5 w-4.5 text-brand-purple" />
          Notes
        </h4>
        <p className="text-xs font-medium text-slate-400">{slide.speakerNotes}</p>
      </div>
    </main>
  );
}
