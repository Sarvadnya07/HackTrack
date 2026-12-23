"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bookmark,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  Info,
  MapPin,
  RotateCw,
  Sparkles,
  UserRound,
} from "lucide-react";
import { BookmarkButton } from "@/components/discover/BookmarkButton";
import { useRecommendations } from "@/hooks/useRecommendations";
import type { RecommendationListParams } from "@/services/api";
import type {
  EventApiRecord,
  RecommendationApiRecord,
  RecommendationReasonApi,
} from "@/types";

const PAGE_SIZE = 6;
const DIFFICULTIES = ["beginner", "intermediate", "advanced", "all_levels"] as const;
const MAX_LENGTHS = { category: 100, event_type: 100, city: 120 } as const;
const FILTER_KEYS = ["category", "event_type", "city", "difficulty"] as const;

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
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(parsed);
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

function joinValues(values: string[]): string {
  const cleaned = values.map((value) => value.trim()).filter(Boolean);
  if (cleaned.length === 0) return "";
  if (cleaned.length === 1) return cleaned[0];
  if (cleaned.length === 2) return `${cleaned[0]} and ${cleaned[1]}`;
  return `${cleaned.slice(0, -1).join(", ")}, and ${cleaned[cleaned.length - 1]}`;
}

function reasonText(reason: RecommendationReasonApi): string | null {
  const values = joinValues(reason.matched_values);
  if (!values) return null;
  switch (reason.code) {
    case "skill_match":
      return `Matches your ${values} ${reason.matched_values.length === 1 ? "skill" : "skills"}`;
    case "city_match":
      return `In ${values}, your selected city`;
    case "saved_category_match":
      return `Similar to ${values} events you saved`;
    case "saved_type_match":
      return `Matches event types you saved: ${values}`;
    default:
      return reason.label;
  }
}

function RecommendationCard({ item }: { item: RecommendationApiRecord }) {
  const event = item.event;
  const imageUrl = safeHttpUrl(event.cover_image_url);
  const reasons = item.reasons
    .map((reason) => ({ reason, text: reasonText(reason) }))
    .filter((entry): entry is { reason: RecommendationReasonApi; text: string } => Boolean(entry.text));

  return (
    <article
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/5 bg-[#090e19]"
      aria-label={event.title}
    >
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" loading="lazy" className="h-36 w-full object-cover" />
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
          <span className="rounded border border-brand-emerald/20 bg-brand-emerald/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-emerald">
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
          {event.difficulty && (
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              <dt className="sr-only">Difficulty</dt>
              <dd className="capitalize">{event.difficulty.replaceAll("_", " ")}</dd>
            </div>
          )}
        </dl>

        {reasons.length > 0 && (
          <div className="mt-4 rounded-xl border border-brand-blue/10 bg-[#0d1527] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Why this event</p>
            <ul className="mt-2 space-y-1.5" aria-label={`Why ${event.title} is recommended`}>
              {reasons.map(({ reason, text }) => (
                <li key={`${reason.code}-${reason.matched_values.join("-")}`} className="flex items-start gap-2 text-xs font-semibold leading-relaxed text-brand-blue">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-purple" aria-hidden="true" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-auto space-y-2 pt-5">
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

function RecommendationsContent() {
  const router = useRouter();
  const pathname = usePathname() ?? "/recommendations";
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const serialized = searchParams.toString();

  const [categoryInput, setCategoryInput] = useState(searchParams.get("category") ?? "");
  const [eventTypeInput, setEventTypeInput] = useState(searchParams.get("event_type") ?? "");
  const [cityInput, setCityInput] = useState(searchParams.get("city") ?? "");

  useEffect(() => {
    const current = new URLSearchParams(serialized);
    setCategoryInput(current.get("category") ?? "");
    setEventTypeInput(current.get("event_type") ?? "");
    setCityInput(current.get("city") ?? "");
  }, [serialized]);

  const pageValue = searchParams.get("page") ?? "1";
  const difficultyValue = searchParams.get("difficulty") ?? "";
  const page = Number(pageValue);
  const textValues = {
    category: searchParams.get("category")?.trim() ?? "",
    event_type: searchParams.get("event_type")?.trim() ?? "",
    city: searchParams.get("city")?.trim() ?? "",
  };
  const validQuery = Number.isInteger(page) && page >= 1
    && (!difficultyValue || DIFFICULTIES.includes(difficultyValue as (typeof DIFFICULTIES)[number]))
    && (Object.keys(MAX_LENGTHS) as Array<keyof typeof MAX_LENGTHS>)
      .every((key) => textValues[key].length <= MAX_LENGTHS[key]);
  const hasActiveFilters = FILTER_KEYS.some((key) => Boolean(searchParams.get(key)));

  const params = useMemo<RecommendationListParams>(() => {
    const current = new URLSearchParams(serialized);
    const values: RecommendationListParams = {
      page: Number.isInteger(page) && page >= 1 ? page : 1,
      page_size: PAGE_SIZE,
    };
    for (const key of ["category", "event_type", "city"] as const) {
      const value = current.get(key)?.trim();
      if (value) values[key] = value;
    }
    const difficulty = current.get("difficulty") ?? "";
    if (DIFFICULTIES.includes(difficulty as (typeof DIFFICULTIES)[number])) {
      values.difficulty = difficulty as NonNullable<RecommendationListParams["difficulty"]>;
    }
    return values;
  }, [page, serialized]);

  const query = useRecommendations(params, validQuery);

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
  }, [categoryInput, eventTypeInput, cityInput, serialized, replaceQuery]);

  const clearFilters = () => {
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
      <main className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div role="alert" className="rounded-2xl border border-red-400/20 bg-red-950/20 p-8">
          <h1 className="text-2xl font-bold text-white">This recommendations link has invalid filters</h1>
          <p className="mt-3 text-sm text-slate-400">The page, difficulty, or filter length is not supported.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-6 rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white"
          >
            Reset recommendations
          </button>
        </div>
      </main>
    );
  }

  const result = query.data;
  const errorMessage = query.error?.message || "The recommendations service could not be reached.";
  const hasFilterInputs = hasActiveFilters || Boolean(categoryInput || eventTypeInput || cityInput);

  return (
    <main className="mx-auto max-w-6xl space-y-7 pb-12">
      <header className="border-b border-white/5 pb-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-brand-blue">
          <Sparkles className="h-4 w-4" aria-hidden="true" /> Rule-based recommendations
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Recommendations</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
          Upcoming published events ranked only from real matches with your profile skills, your city, and
          events you saved. No match percentages, popularity claims, or generated reasons are shown.
        </p>
        <nav className="mt-4 flex flex-wrap gap-2" aria-label="Recommendation shortcuts">
          <Link href="/profile" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-brand-blue/40 hover:text-white">
            <UserRound className="h-3.5 w-3.5" /> Complete profile
          </Link>
          <Link href="/discover" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-brand-blue/40 hover:text-white">
            <Compass className="h-3.5 w-3.5" /> Discover events
          </Link>
          <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-brand-blue/40 hover:text-white">
            <Bookmark className="h-3.5 w-3.5" /> Saved events
          </Link>
        </nav>
      </header>

      <section aria-label="Recommendation filters" className="space-y-3 rounded-2xl border border-white/5 bg-[#090e19] p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
        </div>
        {hasFilterInputs && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple"
          >
            Clear recommendation filters
          </button>
        )}
      </section>

      {query.isFetching && !query.isPending && (
        <p className="text-xs text-slate-500" role="status">Updating recommendations…</p>
      )}

      {query.isPending && (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading recommendations">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-96 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />
          ))}
        </div>
      )}

      {query.isError && (
        <div className="rounded-2xl border border-red-400/20 bg-red-950/20 p-8 text-center" role="alert">
          <h2 className="font-semibold text-white">Recommendations could not be loaded</h2>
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

      {result && (
        <div
          className={`rounded-2xl border p-4 text-sm ${
            result.recommendation_mode === "fallback"
              ? "border-amber-400/20 bg-amber-950/20 text-amber-100"
              : "border-brand-blue/15 bg-brand-blue/5 text-slate-300"
          }`}
          role="status"
        >
          {result.recommendation_mode === "fallback" ? (
            <>
              <h2 className="font-semibold text-amber-100">Discovery fallback</h2>
              <p className="mt-1 leading-relaxed">
                Your profile does not have enough personalization signals yet. These are eligible upcoming
                published events in date order, not personalized matches. Add skills or your city to your
                profile, or save relevant events, to get personalized results.
              </p>
            </>
          ) : (
            <>
              <h2 className="font-semibold text-white">Personalized for your profile</h2>
              <p className="mt-1 leading-relaxed">
                Every event below has at least one real match with your profile or saved-event history.
                Ordering is deterministic and rule-based; it is not a prediction or a probability.
              </p>
            </>
          )}
        </div>
      )}

      {result && result.data.length === 0 && result.pagination.total > 0 && (
        <div className="rounded-2xl border border-white/5 bg-[#090e19] px-6 py-14 text-center" role="status">
          <h2 className="text-lg font-semibold text-white">No recommendations on this page</h2>
          <p className="mt-2 text-sm text-slate-400">
            There are {result.pagination.total} recommendations, but page {result.pagination.page} is past the last page.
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
          {hasActiveFilters ? (
            <>
              <h2 className="text-lg font-semibold text-white">No recommendations match these filters</h2>
              <p className="mt-2 text-sm text-slate-400">Try changing or clearing your filters.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple"
              >
                Clear filters
              </button>
            </>
          ) : result.recommendation_mode === "fallback" ? (
            <>
              <h2 className="text-lg font-semibold text-white">No eligible upcoming events</h2>
              <p className="mt-2 text-sm text-slate-400">
                There are no published upcoming events available right now.
              </p>
              <Link href="/discover" className="mt-5 inline-flex rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white">
                Browse Discover
              </Link>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-white">No meaningful matches yet</h2>
              <p className="mt-2 text-sm text-slate-400">
                No eligible events match your profile skills, city, or saved-event categories right now.
                Update your profile, save relevant events, or browse Discover.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link href="/profile" className="inline-flex rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white">
                  Complete profile
                </Link>
                <Link href="/discover" className="inline-flex rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200">
                  Discover events
                </Link>
              </div>
            </>
          )}
        </div>
      )}

      {result && result.data.length > 0 && (
        <>
          <p className="text-xs text-slate-500" aria-live="polite">
            {result.pagination.total} {result.pagination.total === 1 ? "recommendation" : "recommendations"} · Page {result.pagination.page}
          </p>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {result.data.map((item) => <RecommendationCard key={item.event.id} item={item} />)}
          </div>
          <nav className="flex items-center justify-between border-t border-white/5 pt-5" aria-label="Recommendation pages">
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
        <p className="text-sm text-slate-400" role="status">Waiting for recommendations…</p>
      )}
    </main>
  );
}

function RecommendationsFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-400" role="status">
      Loading recommendations…
    </div>
  );
}

export default function Recommendations() {
  return (
    <Suspense fallback={<RecommendationsFallback />}>
      <RecommendationsContent />
    </Suspense>
  );
}
