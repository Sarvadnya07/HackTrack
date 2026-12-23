"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, RotateCw, ChevronLeft, ChevronRight } from "lucide-react";
import { EventCard } from "@/components/discover/EventCard";
import { DiscoverFilters, FilterSidebar } from "@/components/discover/FilterSidebar";
import { eventKeys, EventListParams, useEvents } from "@/hooks/useDiscover";

const SORT_FIELDS = ["start_date", "created_at", "published_at", "registration_deadline", "title"] as const;
const DIFFICULTIES = ["beginner", "intermediate", "advanced", "all_levels"] as const;
const PAGE_SIZE = 12;
const MAX_LENGTHS = { search: 200, category: 100, event_type: 100, city: 120 } as const;

function validIsoDate(value: string): boolean {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function DiscoverContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const serializedSearchParams = searchParams.toString();
  const latestQueryRef = useRef(serializedSearchParams);
  const requestedQueryRef = useRef<string | null>(null);
  const [searchInput, setSearchInput] = useState(searchParams.get("search") ?? "");
  const [categoryInput, setCategoryInput] = useState(searchParams.get("category") ?? "");
  const [eventTypeInput, setEventTypeInput] = useState(searchParams.get("event_type") ?? "");
  const [cityInput, setCityInput] = useState(searchParams.get("city") ?? "");

  useEffect(() => {
    // Ignore stale intermediate renders while a newer query write is pending.
    if (requestedQueryRef.current !== null && requestedQueryRef.current !== serializedSearchParams) return;
    requestedQueryRef.current = null;
    latestQueryRef.current = serializedSearchParams;
    setSearchInput(searchParams.get("search") ?? "");
    setCategoryInput(searchParams.get("category") ?? "");
    setEventTypeInput(searchParams.get("event_type") ?? "");
    setCityInput(searchParams.get("city") ?? "");
  }, [serializedSearchParams, searchParams]);

  const pageValue = searchParams.get("page") ?? "1";
  const sortValue = searchParams.get("sort_by") ?? "start_date";
  const sortOrderValue = searchParams.get("sort_order") ?? "asc";
  const startFrom = searchParams.get("start_from") ?? "";
  const startTo = searchParams.get("start_to") ?? "";
  const difficultyValue = searchParams.get("difficulty") ?? "";
  const page = Number(pageValue);
  const textValues = {
    search: searchParams.get("search")?.trim() ?? "",
    category: searchParams.get("category")?.trim() ?? "",
    event_type: searchParams.get("event_type")?.trim() ?? "",
    city: searchParams.get("city")?.trim() ?? "",
  };
  const validQuery = Number.isInteger(page) && page >= 1
    && SORT_FIELDS.includes(sortValue as (typeof SORT_FIELDS)[number])
    && (sortOrderValue === "asc" || sortOrderValue === "desc")
    && (!difficultyValue || DIFFICULTIES.includes(difficultyValue as (typeof DIFFICULTIES)[number]))
    && validIsoDate(startFrom) && validIsoDate(startTo)
    && (!startFrom || !startTo || startFrom <= startTo)
    && (Object.keys(MAX_LENGTHS) as Array<keyof typeof MAX_LENGTHS>)
      .every((key) => textValues[key].length <= MAX_LENGTHS[key]);

  const params = useMemo<EventListParams>(() => {
    const values: EventListParams = {
      page: Number.isInteger(page) && page >= 1 ? page : 1,
      page_size: PAGE_SIZE,
      sort_by: SORT_FIELDS.includes(sortValue as (typeof SORT_FIELDS)[number])
        ? sortValue as EventListParams["sort_by"] : "start_date",
      sort_order: sortOrderValue === "desc" ? "desc" : "asc",
    };
    for (const key of ["search", "category", "event_type", "city"] as const) {
      const value = searchParams.get(key)?.trim();
      if (value) values[key] = value;
    }
    if (startFrom) values.start_from = startFrom;
    if (startTo) values.start_to = startTo;
    if (DIFFICULTIES.includes(difficultyValue as (typeof DIFFICULTIES)[number])) {
      values.difficulty = difficultyValue as NonNullable<EventListParams["difficulty"]>;
    }
    return values;
  }, [page, sortValue, sortOrderValue, searchParams, startFrom, startTo, difficultyValue]);

  const eventsQuery = useEvents(params, validQuery);
  const replaceQuery = useCallback((query: string) => {
    if (query === latestQueryRef.current) return;
    latestQueryRef.current = query;
    requestedQueryRef.current = query;
    const targetPath = pathname ?? "/discover";
    router.replace(query ? `${targetPath}?${query}` : targetPath, { scroll: false });
  }, [pathname, router]);
  const updateUrl = useCallback((changes: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(latestQueryRef.current);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    // Keep typed filters that are still waiting for the debounce timer.
    const pendingText = {
      search: searchInput.trim(),
      category: categoryInput.trim(),
      event_type: eventTypeInput.trim(),
      city: cityInput.trim(),
    };
    for (const [key, value] of Object.entries(pendingText)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (resetPage && !("page" in changes)) next.delete("page");
    replaceQuery(next.toString());
  }, [replaceQuery, searchInput, categoryInput, eventTypeInput, cityInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const desired = {
        search: searchInput.trim(),
        category: categoryInput.trim(),
        event_type: eventTypeInput.trim(),
        city: cityInput.trim(),
      };
      const changes: Record<string, string | null> = {};
      for (const key of Object.keys(desired) as Array<keyof typeof desired>) {
        if (desired[key] !== (searchParams.get(key) ?? "")) changes[key] = desired[key] || null;
      }
      if (Object.keys(changes).length > 0) updateUrl(changes);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, categoryInput, eventTypeInput, cityInput, serializedSearchParams, searchParams, updateUrl]);

  const filters: DiscoverFilters = {
    category: categoryInput,
    event_type: eventTypeInput,
    start_from: startFrom,
    start_to: startTo,
    city: cityInput,
    difficulty: difficultyValue,
  };
  const onFilterChange = (key: keyof DiscoverFilters, value: string) => {
    if (key === "category") setCategoryInput(value);
    else if (key === "event_type") setEventTypeInput(value);
    else if (key === "city") setCityInput(value);
    else updateUrl({ [key]: value || null });
  };
  const clearAllFilters = () => {
    setSearchInput("");
    setCategoryInput("");
    setEventTypeInput("");
    setCityInput("");
    replaceQuery("");
  };

  if (!validQuery) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-24 text-center" role="alert">
        <h1 className="text-2xl font-bold text-white">This discovery link has invalid filters</h1>
        <p className="mt-3 text-sm text-slate-400">The page, date range, difficulty, sort option, or filter length is not supported.</p>
        <button type="button" onClick={clearAllFilters} className="mt-6 rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white">Reset discovery</button>
      </div>
    );
  }

  const result = eventsQuery.data;
  const hasActiveSearch = Boolean(params.search);
  const errorMessage = eventsQuery.error instanceof Error
    ? eventsQuery.error.message : "The event service could not be reached.";

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-blue">Developer opportunities</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Discover events</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">Find hackathons, workshops, competitions and other opportunities from their published event details.</p>
      </header>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-4">
        <FilterSidebar filters={filters} onChange={onFilterChange} clearAllFilters={clearAllFilters} />

        <section className="min-w-0 space-y-5 lg:col-span-3" aria-label="Event results">
          <div className="flex flex-col gap-3 rounded-2xl border border-white/5 bg-[#090e19] p-4 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search events"
                placeholder="Search event titles and descriptions"
                maxLength={MAX_LENGTHS.search}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="w-full rounded-xl border border-white/5 bg-[#070a13] py-2.5 pl-10 pr-4 text-sm font-medium text-slate-200 outline-none transition placeholder:text-slate-500 focus:border-brand-blue/30 focus:ring-1 focus:ring-brand-blue/15"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sort
              <select aria-label="Sort events" value={`${sortValue}:${sortOrderValue}`} onChange={(event) => {
                const [sort_by, sort_order] = event.target.value.split(":");
                updateUrl({ sort_by, sort_order });
              }} className="rounded-lg border border-white/10 bg-[#070a13] px-3 py-2 text-xs normal-case tracking-normal text-slate-200 outline-none focus:border-brand-blue/40">
                <option value="start_date:asc">Start date (soonest)</option>
                <option value="start_date:desc">Start date (latest)</option>
                <option value="registration_deadline:asc">Registration deadline</option>
                <option value="published_at:desc">Recently published</option>
                <option value="created_at:desc">Recently added</option>
                <option value="title:asc">Title A–Z</option>
                <option value="title:desc">Title Z–A</option>
              </select>
            </label>
          </div>

          {eventsQuery.isFetching && !eventsQuery.isPending && (
            <p className="text-xs text-slate-500" role="status">Updating results…</p>
          )}

          {eventsQuery.isPending && (
            <div className="grid gap-5 md:grid-cols-2" role="status" aria-label="Loading events">
              {[0, 1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />)}
            </div>
          )}

          {eventsQuery.isError && (
            <div className="rounded-2xl border border-red-400/20 bg-red-950/20 p-8 text-center" role="alert">
              <h2 className="font-semibold text-white">Events could not be loaded</h2>
              <p className="mt-2 text-sm text-slate-400">{errorMessage}</p>
              <button type="button" onClick={() => void eventsQuery.refetch()} className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-brand-blue/40">
                <RotateCw className="h-4 w-4" /> Try again
              </button>
            </div>
          )}

          {result && result.data.length === 0 && result.pagination.total > 0 && (
            <div className="rounded-2xl border border-white/5 bg-[#090e19] px-6 py-14 text-center" role="status">
              <h2 className="text-lg font-semibold text-white">No events on this page</h2>
              <p className="mt-2 text-sm text-slate-400">There are {result.pagination.total} matching events, but page {result.pagination.page} is past the last page.</p>
              <button type="button" onClick={() => updateUrl({ page: null }, false)} className="mt-5 text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple">Go to first page</button>
            </div>
          )}

          {result && result.data.length === 0 && result.pagination.total === 0 && (
            <div className="rounded-2xl border border-white/5 bg-[#090e19] px-6 py-14 text-center" role="status">
              <h2 className="text-lg font-semibold text-white">{hasActiveSearch ? "No events match your search" : "No events match these filters"}</h2>
              <p className="mt-2 text-sm text-slate-400">Try changing your search or clearing some filters.</p>
              <button type="button" onClick={clearAllFilters} className="mt-5 text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple">Clear search and filters</button>
            </div>
          )}

          {result && result.data.length > 0 && (
            <>
              <p className="text-xs text-slate-500" aria-live="polite">
                {result.pagination.total} {result.pagination.total === 1 ? "event" : "events"}
                {result.pagination.total > 0 && ` · Page ${result.pagination.page}`}
              </p>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {result.data.map((event) => <EventCard key={event.id} event={event} />)}
              </div>
              <nav className="flex items-center justify-between border-t border-white/5 pt-5" aria-label="Event result pages">
                <button type="button" disabled={page <= 1 || eventsQuery.isFetching} onClick={() => updateUrl({ page: String(page - 1) }, false)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 disabled:cursor-not-allowed disabled:opacity-40">
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <span className="text-xs text-slate-500">Page {result.pagination.page}</span>
                <button type="button" disabled={!result.pagination.has_next || eventsQuery.isFetching} onClick={() => updateUrl({ page: String(page + 1) }, false)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 disabled:cursor-not-allowed disabled:opacity-40">
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            </>
          )}

          {!eventsQuery.isPending && !eventsQuery.isError && !result && (
            <p className="text-sm text-slate-400" role="status">Waiting for event results…</p>
          )}
        </section>
      </div>
    </main>
  );
}

function DiscoverFallback() {
  return <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-400" role="status">Loading discovery…</div>;
}

export default function Discover() {
  return <Suspense fallback={<DiscoverFallback />}><DiscoverContent /></Suspense>;
}
