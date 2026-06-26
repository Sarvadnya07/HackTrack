import Link from "next/link";
import { Bookmark, MapPin, Calendar, Award, BarChart } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function EventCard({ event }: { event: any }) {
  const isFeatured = event.featured;

  return (
    <Card className={`glass-panel rounded-2xl relative overflow-hidden transition-all duration-300 hover:scale-[1.01] hover:border-brand-indigo/25 hover:shadow-brand-indigo/10 ${
      isFeatured 
        ? "md:col-span-2 border-brand-blue/20 bg-gradient-to-br from-[#0c1328] via-[#0d1324] to-[#070a13]" 
        : "border-white/5 bg-[#090f1d]"
    }`}>
      <CardContent className="p-6 flex flex-col justify-between h-full">
        <div className="flex items-start justify-between">
          <div className="flex flex-wrap gap-2">
            {event.tags.map((tag: string) => (
              <span
                key={tag}
                className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded ${
                  tag === "AI/ML" || tag === "FinTech"
                    ? "bg-brand-purple/10 border border-brand-purple/20 text-brand-purple"
                    : "bg-brand-blue/10 border border-brand-blue/20 text-brand-blue"
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {event.matchPercentage && (
              <span className="text-[10px] font-semibold text-brand-emerald bg-brand-emerald/10 border border-brand-emerald/20 px-2 py-0.5 rounded">
                {event.matchPercentage}% Match
              </span>
            )}
            <button className="text-slate-500 hover:text-brand-blue transition-colors">
              <Bookmark className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div className="mt-4 flex-1">
          <h3 className={`font-bold tracking-tight text-white leading-snug ${isFeatured ? "text-xl sm:text-2xl" : "text-base"}`}>
            {event.title}
          </h3>
          <p className="text-slate-400 text-xs mt-1.5 font-medium tracking-wide">
            Organized by {event.organizer}
          </p>
        </div>

        <div className={`grid grid-cols-2 gap-y-4 gap-x-2 mt-6 pt-4 border-t border-white/5 text-xs text-slate-400 ${
          isFeatured ? "sm:grid-cols-4" : ""
        }`}>
          <div className="flex items-center gap-2 font-medium">
            <MapPin className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="truncate">{event.location}</span>
          </div>
          <div className="flex items-center gap-2 font-medium">
            <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
            <span>{event.date}</span>
          </div>
          <div className="flex items-center gap-2 font-medium">
            <Award className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="text-brand-emerald font-semibold">{event.prizePool}</span>
          </div>
          <div className="flex items-center gap-2 font-medium">
            <BarChart className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="uppercase text-[10px] font-bold">{event.difficulty}</span>
          </div>
        </div>

        <div className="mt-6">
          <Link
            href={`/events/${event.id}`}
            className="w-full py-2.5 bg-slate-950/60 border border-white/5 hover:border-brand-blue/30 text-[10px] font-bold uppercase tracking-widest text-slate-300 hover:text-white rounded-xl transition-all flex items-center justify-center gap-1.5"
          >
            View Details <span>→</span>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
