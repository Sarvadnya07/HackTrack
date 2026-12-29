"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bookmark,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  RotateCw,
  Search,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookmarkButton } from "@/components/discover/BookmarkButton";
import { useSavedEvents } from "@/hooks/useSavedEvents";
import { savedEventsApi, type SavedEventListParams } from "@/services/api";
import type { EventApiRecord, ParticipationStatus, SavedEventApiRecord } from "@/types";

const PARTICIPATION_STATUS_OPTIONS: ReadonlyArray<{ value: ParticipationStatus; label: string }> = [
  { value: "interested", label: "Interested" },
  { value: "saved", label: "Saved" },
  { value: "applied", label: "Applied (self-reported)" },
  { value: "participating", label: "Participating" },
  { value: "completed", label: "Completed" },
  { value: "not_pursuing", label: "Not pursuing" },
];

const PAGE_SIZE = 6;
const DIFFICULTIES = ["beginner", "intermediate", "advanced", "all_levels"] as const;
const MAX_LENGTHS = { search: 200, category: 100, event_type: 100, city: 120 } as const;
const FILTER_KEYS = ["search", "category", "event_type", "city", "difficulty", "start_from", "start_to"] as const;

function validIsoDate(value: string): boolean {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function safeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(`${value}T12:00:00`));
}

function eventDates(event: EventApiRecord): string {
  if (!event.start_date && !event.end_date) return "Dates not provided";
  if (!event.start_date) return `Ends ${formatDate(event.end_date!)}`;
  if (!event.end_date || event.start_date === event.end_date) return formatDate(event.start_date);
  return `${formatDate(event.start_date)} – ${formatDate(event.end_date)}`;
}

function locationText(event: EventApiRecord): string {
  if (event.format === "online") return "Online";
  const structured = [event.venue, event.address, event.city, event.state, event.country]
    .filter((part): part is string => Boolean(part?.trim()));
  const value = [...new Set(structured)].join(", ") || event.location?.trim();
  return value || "Location not provided";
}

function formatSavedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Saved time unavailable";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function statusStyles(status: EventApiRecord["status"]): string {
  if (status === "cancelled") return "border-red-500/20 bg-red-950/30 text-red-300";
  if (status === "completed") return "border-white/10 bg-white/5 text-slate-400";
  return "border-brand-emerald/20 bg-brand-emerald/10 text-brand-emerald";
}

function SavedEventCard({ item }: { item: SavedEventApiRecord }) {
  const event = item.event;
  const imageUrl = safeHttpUrl(event.cover_image_url);
  const queryClient = useQueryClient();
  const statusMutation = useMutation({
    mutationFn: (nextStatus: ParticipationStatus) => savedEventsApi.updateStatus(event.id, nextStatus),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["saved-events"] });
    },
  });
  const selectId = `status-${event.id}`;
  const currentStatus = PARTICIPATION_STATUS_OPTIONS.some((o) => o.value === item.saved_status)
    ? (item.saved_status as ParticipationStatus)
    : "saved";

  return (
    <article
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/5 bg-[#090e19]"
      aria-label={event.title}
    >
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          loading="lazy"
          className="h-36 w-full object-cover"
        />
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-brand-blue/20 bg-brand-blue/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-blue">
            {event.category}
          </span>
          {event.event_type && (
            <span className="rounded border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">
              {event.event_type}
            </span>
          )}
          <span className={`rounded border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${statusStyles(event.status)}`}>
            {event.status}
          </span>
        </div>

        <h2 className="mt-3 text-base font-bold leading-snug tracking-tight text-white">{event.title}</h2>
        {event.organizer && (
          <p className="mt-1 text-xs font-medium text-slate-400">Organized by {event.organizer}</p>
        )}
        {event.description ? (
          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-400">{event.description}</p>
        ) : (
          <p className="mt-3 text-sm text-slate-500">No description provided.</p>
        )}

        <dl className="mt-4 space-y-2 text-xs text-slate-400">
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <dt className="sr-only">Event date</dt>
            <dd>{eventDates(event)}</dd>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <dt className="sr-only">Location</dt>
            <dd>{locationText(event)}</dd>
          </div>
          <div className="flex items-start gap-2">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <dt className="sr-only">Saved</dt>
            <dd>Saved {formatSavedAt(item.saved_at)}</dd>
          </div>
        </dl>

        <div className="mt-auto space-y-2 pt-5">
          <div className="space-y-1">
            <label htmlFor={selectId} className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              My progress
            </label>
            <select
              id={selectId}
              aria-label={`Participation status for ${event.title}`}
              value={currentStatus}
              disabled={statusMutation.isPending}
              onChange={(e) => statusMutation.mutate(e.target.value as ParticipationStatus)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-xs font-semibold text-slate-200 focus:border-brand-blue/40 focus:outline-none disabled:opacity-60"
            >
              {PARTICIPATION_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {statusMutation.isError && (
              <p role="alert" className="text-[11px] text-red-300">
                Could not update status. Please try again.
              </p>
            )}
          </div>
          <BookmarkButton
            eventId={event.id}
            eventTitle={event.title}
            saveAllowed={event.status === "published"}
            variant="list"
          />
          <Link
            href={`/events/${encodeURIComponent(event.id)}`}
            aria-label={`View details for ${event.title}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-slate-950/60 py-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-300 transition-all hover:border-brand-blue/30 hover:text-white"
          >
            View event details <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

function SavedEventsContent() {
  const router = useRouter();
  const pathname = usePathname() ?? "/dashboard";
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const serialized = searchParams.toString();

  const [searchInput, setSearchInput] = useState(searchParams.get("search") ?? "");
  const [categoryInput, setCategoryInput] = useState(searchParams.get("category") ?? "");
  const [eventTypeInput, setEventTypeInput] = useState(searchParams.get("event_type") ?? "");
  const [cityInput, setCityInput] = useState(searchParams.get("city") ?? "");

  useEffect(() => {
    const current = new URLSearchParams(serialized);
    setSearchInput(current.get("search") ?? "");
    setCategoryInput(current.get("category") ?? "");
    setEventTypeInput(current.get("event_type") ?? "");
    setCityInput(current.get("city") ?? "");
  }, [serialized]);

  const pageValue = searchParams.get("page") ?? "1";
  const difficultyValue = searchParams.get("difficulty") ?? "";
  const startFrom = searchParams.get("start_from") ?? "";
  const startTo = searchParams.get("start_to") ?? "";
  const page = Number(pageValue);
  const textValues = {
    search: searchParams.get("search")?.trim() ?? "",
    category: searchParams.get("category")?.trim() ?? "",
    event_type: searchParams.get("event_type")?.trim() ?? "",
    city: searchParams.get("city")?.trim() ?? "",
  };
  const validQuery = Number.isInteger(page) && page >= 1
    && (!difficultyValue || DIFFICULTIES.includes(difficultyValue as (typeof DIFFICULTIES)[number]))
    && validIsoDate(startFrom) && validIsoDate(startTo)
    && (!startFrom || !startTo || startFrom <= startTo)
    && (Object.keys(MAX_LENGTHS) as Array<keyof typeof MAX_LENGTHS>)
      .every((key) => textValues[key].length <= MAX_LENGTHS[key]);
  const hasActiveFilters = FILTER_KEYS.some((key) => Boolean(searchParams.get(key)));

  const params = useMemo<SavedEventListParams>(() => {
    const values: SavedEventListParams = {
      page: Number.isInteger(page) && page >= 1 ? page : 1,
      page_size: PAGE_SIZE,
    };
    for (const key of ["search", "category", "event_type", "city"] as const) {
      const value = searchParams.get(key)?.trim();
      if (value) values[key] = value;
    }
    if (DIFFICULTIES.includes(difficultyValue as (typeof DIFFICULTIES)[number])) {
      values.difficulty = difficultyValue as NonNullable<SavedEventListParams["difficulty"]>;
    }
    if (startFrom) values.start_from = startFrom;
    if (startTo) values.start_to = startTo;
    return values;
  }, [page, searchParams, difficultyValue, startFrom, startTo]);

  const query = useSavedEvents(params, validQuery);

  const replaceQuery = useCallback((queryString: string) => {
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }, [pathname, router]);

  const updateUrl = useCallback((changes: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(serialized);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    if (resetPage && !("page" in changes)) next.delete("page");
    replaceQuery(next.toString());
  }, [serialized, replaceQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const current = new URLSearchParams(serialized);
      const desired = {
        search: searchInput.trim(),
        category: categoryInput.trim(),
        event_type: eventTypeInput.trim(),
        city: cityInput.trim(),
      };
      let changed = false;
      for (const key of Object.keys(desired) as Array<keyof typeof desired>) {
        if (desired[key] !== (current.get(key) ?? "")) {
          if (desired[key]) current.set(key, desired[key]);
          else current.delete(key);
          changed = true;
        }
      }
      if (changed) {
        current.delete("page");
        replaceQuery(current.toString());
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, categoryInput, eventTypeInput, cityInput, serialized, replaceQuery]);

  const clearFilters = () => {
    setSearchInput("");
    setCategoryInput("");
    setEventTypeInput("");
    setCityInput("");
    replaceQuery("");
  };

  const updatePage = (nextPage: number) => {
    const next = new URLSearchParams(serialized);
    if (nextPage <= 1) next.delete("page");
    else next.set("page", String(nextPage));
    replaceQuery(next.toString());
  };

  if (!validQuery) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div role="alert" className="rounded-2xl border border-red-400/20 bg-red-950/20 p-8">
          <h1 className="text-2xl font-bold text-white">This saved events link has invalid filters</h1>
          <p className="mt-3 text-sm text-slate-400">The page, date range, difficulty, or filter length is not supported.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-6 rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white"
          >
            Reset saved events
          </button>
        </div>
      </div>
    );
  }

  const result = query.data;
  const errorMessage = query.error?.message || "The saved events service could not be reached.";
  const hasFilterInputs = hasActiveFilters || Boolean(searchInput || categoryInput || eventTypeInput || cityInput);

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-12">
      <header className="border-b border-white/5 pb-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-brand-blue">
          <Bookmark className="h-4 w-4" aria-hidden="true" /> Your saved events
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Saved Events</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Events you saved to your account. Saved events stay here after refresh and new sign-ins.
        </p>
      </header>

      <section aria-label="Saved event filters" className="space-y-3 rounded-2xl border border-white/5 bg-[#090e19] p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative sm:col-span-2 xl:col-span-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search saved events"
              placeholder="Search saved events"
              maxLength={MAX_LENGTHS.search}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="w-full rounded-xl border border-white/5 bg-[#070a13] py-2.5 pl-10 pr-4 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-blue/30"
            />
          </div>
          <input
            type="text"
            aria-label="Category"
            placeholder="Category"
            maxLength={MAX_LENGTHS.category}
            value={categoryInput}
            onChange={(event) => setCategoryInput(event.target.value)}
            className="rounded-xl border border-white/5 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-blue/30"
          />
          <input
            type="text"
            aria-label="Event type"
            placeholder="Event type"
            maxLength={MAX_LENGTHS.event_type}
            value={eventTypeInput}
            onChange={(event) => setEventTypeInput(event.target.value)}
            className="rounded-xl border border-white/5 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-blue/30"
          />
          <input
            type="text"
            aria-label="City"
            placeholder="City"
            maxLength={MAX_LENGTHS.city}
            value={cityInput}
            onChange={(event) => setCityInput(event.target.value)}
            className="rounded-xl border border-white/5 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-blue/30"
          />
          <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Difficulty
            <select
              aria-label="Difficulty"
              value={difficultyValue}
              onChange={(event) => updateUrl({ difficulty: event.target.value || null })}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#070a13] px-3 py-2.5 text-sm normal-case tracking-normal text-slate-200 outline-none focus:border-brand-blue/40"
            >
              <option value="">All levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="all_levels">All levels</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Starts after
            <input
              type="date"
              aria-label="Starts after"
              value={startFrom}
              onChange={(event) => updateUrl({ start_from: event.target.value || null })}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#070a13] px-3 py-2.5 text-sm normal-case tracking-normal text-slate-200 outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Starts before
            <input
              type="date"
              aria-label="Starts before"
              value={startTo}
              onChange={(event) => updateUrl({ start_to: event.target.value || null })}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#070a13] px-3 py-2.5 text-sm normal-case tracking-normal text-slate-200 outline-none focus:border-brand-blue/40"
            />
          </label>
        </div>
        {hasFilterInputs && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple"
          >
            Clear saved-event filters
          </button>
        )}
      </section>

      {query.isFetching && !query.isPending && (
        <p className="text-xs text-slate-500" role="status">Updating saved events…</p>
      )}

      {query.isPending && (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading saved events">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-72 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />
          ))}
        </div>
      )}

      {query.isError && (
        <div className="rounded-2xl border border-red-400/20 bg-red-950/20 p-8 text-center" role="alert">
          <h2 className="font-semibold text-white">Saved events could not be loaded</h2>
          <p className="mt-2 text-sm text-slate-400">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-brand-blue/40"
          >
            <RotateCw className="h-4 w-4" /> Try again
          </button>
        </div>
      )}

      {result && result.data.length === 0 && result.pagination.total > 0 && (
        <div className="rounded-2xl border border-white/5 bg-[#090e19] px-6 py-14 text-center" role="status">
          <h2 className="text-lg font-semibold text-white">No saved events on this page</h2>
          <p className="mt-2 text-sm text-slate-400">
            There are {result.pagination.total} saved events, but page {result.pagination.page} is past the last page.
          </p>
          <button
            type="button"
            onClick={() => updatePage(1)}
            className="mt-5 text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple"
          >
            Go to first page
          </button>
        </div>
      )}

      {result && result.data.length === 0 && result.pagination.total === 0 && (
        <div className="rounded-2xl border border-white/5 bg-[#090e19] px-6 py-14 text-center" role="status">
          <h2 className="text-lg font-semibold text-white">
            {hasActiveFilters ? "No saved events match your filters" : "No saved events yet"}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            {hasActiveFilters
              ? "Try changing or clearing your filters."
              : "Save events from Discover to keep them in your account."}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple"
            >
              Clear filters and search
            </button>
          ) : (
            <Link
              href="/discover"
              className="mt-5 inline-flex rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white"
            >
              Discover events
            </Link>
          )}
        </div>
      )}

      {result && result.data.length > 0 && (
        <>
          <p className="text-xs text-slate-500" aria-live="polite">
            {result.pagination.total} {result.pagination.total === 1 ? "saved event" : "saved events"} · Page {result.pagination.page}
          </p>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {result.data.map((item) => <SavedEventCard key={item.event.id} item={item} />)}
          </div>
          <nav className="flex items-center justify-between border-t border-white/5 pt-5" aria-label="Saved event pages">
            <button
              type="button"
              disabled={page <= 1 || query.isFetching}
              onClick={() => updatePage(page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <span className="text-xs text-slate-500">Page {result.pagination.page}</span>
            <button
              type="button"
              disabled={!result.pagination.has_next || query.isFetching}
              onClick={() => updatePage(page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </nav>
        </>
      )}

      {!query.isPending && !query.isError && !result && (
        <p className="text-sm text-slate-400" role="status">Waiting for saved events…</p>
      )}
    </div>
  );
}

function SavedEventsFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-400" role="status">
      Loading saved events…
    </div>
  );
}

export default function Dashboard() {
  return (
    <Suspense fallback={<SavedEventsFallback />}>
      <SavedEventsContent />
    </Suspense>
  );
}
