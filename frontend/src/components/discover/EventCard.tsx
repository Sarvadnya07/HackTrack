import Link from "next/link";
import { MapPin, Calendar, Award, BarChart } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { BookmarkButton } from "@/components/discover/BookmarkButton";
import type { EventApiRecord } from "@/types";

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    new Date(`${value}T12:00:00`),
  );
}

function eventDates(event: EventApiRecord): string {
  if (!event.start_date) return "Dates not provided";
  const start = formatDate(event.start_date);
  if (!event.end_date || event.end_date === event.start_date) return start;
  return `${start} – ${formatDate(event.end_date)}`;
}

function eventLocation(event: EventApiRecord): string {
  if (event.format === "online") return "Online";
  const structured = [event.venue, event.address, event.city, event.state, event.country]
    .filter((part): part is string => Boolean(part?.trim()));
  const value = structured.join(", ") || event.location?.trim();
  return value || "Location not provided";
}

export function EventCard({ event }: { event: EventApiRecord }) {
  const tags = [event.category, event.event_type, ...event.tags].filter(
    (tag, index, all): tag is string => Boolean(tag) && all.indexOf(tag) === index,
  );

  return (
    <Card className="glass-panel rounded-2xl relative overflow-hidden border border-white/5 bg-[#090f1d] transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-indigo/25 hover:shadow-brand-indigo/10">
      <CardContent className="flex h-full flex-col justify-between p-6">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span key={tag} className="rounded border border-brand-blue/20 bg-brand-blue/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-blue">
                  {tag}
                </span>
              ))}
            </div>
            {event.status !== "published" && (
              <span className={`rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${
                event.status === "cancelled"
                  ? "border-red-500/20 bg-red-950/30 text-red-300"
                  : "border-white/10 bg-white/5 text-slate-400"
              }`}>
                {event.status}
              </span>
            )}
          </div>

          <h3 className="mt-4 text-lg font-bold leading-snug tracking-tight text-white">
            {event.title}
          </h3>
          {event.organizer && (
            <p className="mt-1.5 text-xs font-medium tracking-wide text-slate-400">
              Organized by {event.organizer}
            </p>
          )}
          {event.description && (
            <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-400">
              {event.description}
            </p>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-white/5 pt-4 text-xs text-slate-400 sm:grid-cols-2">
          <div className="flex min-w-0 items-center gap-2 font-medium">
            <MapPin className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="truncate">{eventLocation(event)}</span>
          </div>
          <div className="flex items-center gap-2 font-medium">
            <Calendar className="h-4 w-4 shrink-0 text-slate-500" />
            <span>{eventDates(event)}</span>
          </div>
          {event.prize_pool && (
            <div className="flex items-center gap-2 font-medium">
              <Award className="h-4 w-4 shrink-0 text-slate-500" />
              <span className="text-brand-emerald">{event.prize_pool}</span>
            </div>
          )}
          {event.difficulty && (
            <div className="flex items-center gap-2 font-medium">
              <BarChart className="h-4 w-4 shrink-0 text-slate-500" />
              <span className="uppercase">{event.difficulty.replaceAll("_", " ")}</span>
            </div>
          )}
        </div>

        <BookmarkButton
          eventId={event.id}
          eventTitle={event.title}
          saveAllowed={event.status === "published"}
        />

        <Link
          href={`/events/${encodeURIComponent(event.id)}`}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-slate-950/60 py-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-300 transition-all hover:border-brand-blue/30 hover:text-white"
        >
          View Details <span aria-hidden="true">→</span>
        </Link>
      </CardContent>
    </Card>
  );
}
