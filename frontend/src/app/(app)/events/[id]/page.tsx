"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, ExternalLink, MapPin, RotateCw } from "lucide-react";
import { useEvent } from "@/hooks/useDiscover";
import { BookmarkButton } from "@/components/discover/BookmarkButton";
import { AddToCalendarButton } from "@/components/events/AddToCalendarButton";
import type { EventApiRecord } from "@/types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(`${value}T12:00:00`));
}

function formatTimestamp(value: string, timezone: string): string {
  const date = new Date(value);
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short", timeZone: timezone }).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short", timeZone: "UTC", timeZoneName: "short" }).format(date);
  }
}

function dateRange(event: EventApiRecord): string | null {
  if (!event.start_date && !event.end_date) return null;
  if (!event.start_date) return `Ends ${formatDate(event.end_date!)}`;
  if (!event.end_date || event.start_date === event.end_date) return formatDate(event.start_date);
  return `${formatDate(event.start_date)} – ${formatDate(event.end_date)}`;
}

function safeExternalUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function locationText(event: EventApiRecord): string | null {
  if (event.format === "online") return "Online";
  const parts = [event.venue, event.address, event.city, event.state, event.country]
    .filter((part): part is string => Boolean(part?.trim()));
  if (parts.length) return [...new Set(parts)].join(", ");
  return event.location?.trim() || null;
}

function EventDetail({ event }: { event: EventApiRecord }) {
  const dates = dateRange(event);
  const location = locationText(event);
  const skills = event.required_skills;
  const organizerUrl = safeExternalUrl(event.organizer_url);
  const registrationUrl = safeExternalUrl(event.registration_url);
  const sourceUrl = safeExternalUrl(event.source_url);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link href="/discover" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 transition hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Back to events
      </Link>

      <header className="relative mt-6 overflow-hidden rounded-3xl border border-white/5 bg-[#090e19] px-6 py-10 sm:px-10 md:py-14">
        <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-brand-blue/10 blur-[100px]" />
        <div className="relative space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-brand-blue/20 bg-brand-blue/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-blue">{event.category}</span>
            {event.event_type && <span className="rounded border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">{event.event_type}</span>}
            <span className={`rounded border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${event.status === "cancelled" ? "border-red-500/20 bg-red-950/30 text-red-300" : "border-white/10 bg-white/5 text-slate-300"}`}>{event.status}</span>
          </div>
          <h1 className="max-w-4xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl md:text-5xl">{event.title}</h1>
          {event.organizer && (
            <p className="text-sm text-slate-400">
              Organized by {event.organizer}
              {organizerUrl && <> · <a href={organizerUrl} target="_blank" rel="noreferrer" className="text-brand-blue hover:underline">Organizer website</a></>}
            </p>
          )}
          {(dates || location) && (
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300">
              {dates && <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-brand-blue" />{dates}</span>}
              {location && <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-brand-blue" />{location}</span>}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[200px] max-w-xs flex-1">
              <BookmarkButton
                eventId={event.id}
                eventTitle={event.title}
                saveAllowed={event.status === "published"}
                variant="detail"
              />
            </div>
            <AddToCalendarButton event={event} />
          </div>
        </div>
      </header>

      {event.status === "cancelled" && (
        <div className="mt-6 rounded-xl border border-red-400/20 bg-red-950/20 p-4 text-sm text-red-200" role="status">This event has been cancelled.</div>
      )}
      {event.status === "completed" && (
        <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300" role="status">This event is marked as completed.</div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-white/5 bg-[#090e19] p-6 sm:p-8">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">About this event</h2>
            {event.description
              ? <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-400">{event.description}</p>
              : <p className="mt-4 text-sm text-slate-500">A description has not been provided.</p>}
            {event.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2" aria-label="Event tags">
                {event.tags.map((tag) => <span key={tag} className="rounded-md border border-white/10 bg-slate-950/50 px-3 py-1.5 text-xs text-slate-300">{tag}</span>)}
              </div>
            )}
            {skills.length > 0 && (
              <div className="mt-7">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Required skills</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {skills.map((skill) => <span key={skill} className="rounded-md border border-brand-indigo/15 bg-brand-indigo/10 px-3 py-1.5 font-mono text-xs text-slate-300">{skill}</span>)}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/5 bg-[#090e19] p-6 sm:p-8">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Event information</h2>
            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              {event.registration_deadline && <div><dt className="text-xs text-slate-500">Registration deadline</dt><dd className="mt-1 text-sm text-slate-200">{formatTimestamp(event.registration_deadline, event.timezone)}</dd></div>}
              {event.difficulty && <div><dt className="text-xs text-slate-500">Difficulty</dt><dd className="mt-1 text-sm capitalize text-slate-200">{event.difficulty.replaceAll("_", " ")}</dd></div>}
              <div><dt className="text-xs text-slate-500">Format</dt><dd className="mt-1 text-sm capitalize text-slate-200">{event.format}</dd></div>
              <div><dt className="text-xs text-slate-500">Event timezone</dt><dd className="mt-1 text-sm text-slate-200">{event.timezone}</dd></div>
              {event.prize_pool && <div><dt className="text-xs text-slate-500">Prize pool</dt><dd className="mt-1 text-sm text-slate-200">{event.prize_pool}</dd></div>}
            </dl>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-white/5 bg-[#090e19] p-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Registration</h2>
            {registrationUrl
              ? <a href={registrationUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-indigo to-brand-blue px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:brightness-110">Visit registration page <ExternalLink className="h-4 w-4" /></a>
              : <p className="mt-3 text-sm leading-6 text-slate-400">A registration link has not been provided.</p>}
          </section>

          {sourceUrl && (
            <section className="rounded-2xl border border-white/5 bg-[#090e19] p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Source</h2>
              <a href={sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 break-all text-sm text-brand-blue hover:underline">View original event listing <ExternalLink className="h-4 w-4 shrink-0" /></a>
              {event.last_verified_at && <p className="mt-3 text-xs text-slate-500">Last verified {formatTimestamp(event.last_verified_at, event.timezone)}</p>}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function EventDetails() {
  const params = useParams<{ id: string | string[] }>();
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] ?? "" : rawId ?? "";
  const validId = UUID_PATTERN.test(id);
  const eventQuery = useEvent(id, validId);

  if (!validId) {
    return <EventState title="Invalid event link" message="This URL does not contain a valid event identifier." />;
  }
  if (eventQuery.isPending) {
    return <div className="mx-auto max-w-7xl px-4 py-10" role="status" aria-label="Loading event"><div className="h-56 animate-pulse rounded-3xl border border-white/5 bg-white/[0.03]" /><div className="mt-6 h-64 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" /></div>;
  }
  if (eventQuery.isError) {
    const error = eventQuery.error as { message?: string; status?: number };
    if (error.status === 404) {
      return <EventState title="Event not found" message="This event may have been removed or is not publicly available." />;
    }
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center" role="alert">
        <h1 className="text-2xl font-bold text-white">Event details could not be loaded</h1>
        <p className="mt-3 text-sm text-slate-400">{error.message || "The event service could not be reached."}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => void eventQuery.refetch()} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-brand-blue/40"><RotateCw className="h-4 w-4" /> Try again</button>
          <Link href="/discover" className="inline-flex rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-brand-blue/40">Back to Discover</Link>
        </div>
      </div>
    );
  }
  if (!eventQuery.data) return <EventState title="Event not found" message="This event is not publicly available." />;
  return <EventDetail event={eventQuery.data} />;
}

function EventState({ title, message }: { title: string; message: string }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 text-center" role="status">
      <h1 className="text-2xl font-bold text-white">{title}</h1>
      <p className="mt-3 text-sm text-slate-400">{message}</p>
      <Link href="/discover" className="mt-6 inline-flex rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-brand-blue/40">Back to Discover</Link>
    </div>
  );
}
