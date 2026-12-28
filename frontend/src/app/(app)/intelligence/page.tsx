"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, CalendarDays, MapPin, RotateCw, Search, Trophy } from "lucide-react";
import { analyticsApi, searchApi, type SearchParams } from "@/services/api";
import type { EventApiRecord } from "@/types";

export default function IntelligenceSearchPage() {
  const [queryInput, setQueryInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [format, setFormat] = useState<"" | "online" | "offline" | "hybrid">("");
  const [difficulty, setDifficulty] = useState<"" | "beginner" | "intermediate" | "advanced" | "all_levels">("");
  const [tag, setTag] = useState("");
  const [hasPrize, setHasPrize] = useState(false);
  const [sortBy, setSortBy] = useState<NonNullable<SearchParams["sort_by"]>>("start_date");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  const searchParams: SearchParams = {
    q: debouncedQuery || undefined,
    city: city.trim() || undefined,
    category: category.trim() || undefined,
    format: format || undefined,
    difficulty: difficulty || undefined,
    tag: tag.trim() || undefined,
    has_prize: hasPrize ? true : undefined,
    sort_by: sortBy,
    sort_order: sortBy === "title" ? "asc" : "asc",
    page,
    page_size: 12,
  };

  const searchQuery = useQuery({
    queryKey: ["search", searchParams],
    queryFn: () => searchApi.events(searchParams),
  });

  const analyticsQuery = useQuery({
    queryKey: ["analytics", "overview"],
    queryFn: () => analyticsApi.overview(),
    staleTime: 60_000,
  });

  const events: EventApiRecord[] = searchQuery.data?.data ?? [];
  const pagination = searchQuery.data?.pagination;
  const overview = analyticsQuery.data;

  const clearFilters = () => {
    setQueryInput("");
    setDebouncedQuery("");
    setCity("");
    setCategory("");
    setFormat("");
    setDifficulty("");
    setTag("");
    setHasPrize(false);
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-12">
      <header className="border-b border-white/5 pb-5">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-brand-blue">
          <BarChart3 className="h-4 w-4" aria-hidden="true" /> Live Search &amp; Analytics
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white">Opportunity Intelligence</h1>
        <p className="mt-1 text-sm text-slate-400">
          PostgreSQL-backed search and real-time opportunity aggregates across published HackTrack records.
        </p>
      </header>

      {/* Real Analytics Summary */}
      <section aria-label="Platform opportunity metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Records</p>
          <p className="mt-2 text-3xl font-extrabold text-white">
            {analyticsQuery.isPending ? "…" : overview ? overview.total_events : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Published Opportunities</p>
          <p className="mt-2 text-3xl font-extrabold text-brand-emerald">
            {analyticsQuery.isPending ? "…" : overview ? overview.published_events : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Deadlines (Next 7 Days)</p>
          <p className="mt-2 text-3xl font-extrabold text-amber-300">
            {analyticsQuery.isPending ? "…" : overview ? overview.upcoming_deadlines_7d : "—"}
          </p>
        </div>
      </section>

      {overview && (overview.events_by_category.length > 0 || overview.events_by_city.length > 0) && (
        <section aria-label="Distribution breakdown" className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">By Category</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {overview.events_by_category.map((b) => (
                <li key={b.label} className="flex items-center justify-between text-slate-300">
                  <span>{b.label}</span>
                  <span className="font-mono text-xs text-brand-blue">{b.count}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">By City</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {overview.events_by_city.map((b) => (
                <li key={b.label} className="flex items-center justify-between text-slate-300">
                  <span>{b.label}</span>
                  <span className="font-mono text-xs text-brand-blue">{b.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Real Search Form */}
      <section aria-label="Search opportunities" className="space-y-3 rounded-2xl border border-white/5 bg-[#090e19] p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search keyword"
              placeholder="Search title, description, organizer, venue…"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              className="w-full rounded-xl border border-white/5 bg-[#070a13] py-2.5 pl-10 pr-4 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-blue/30"
            />
          </div>
          <input
            type="text"
            aria-label="City filter"
            placeholder="City (e.g. Pune)"
            value={city}
            onChange={(e) => { setCity(e.target.value); setPage(1); }}
            className="rounded-xl border border-white/5 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-blue/30"
          />
          <input
            type="text"
            aria-label="Category filter"
            placeholder="Category (e.g. Hackathon)"
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            className="rounded-xl border border-white/5 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-blue/30"
          />
          <input
            type="text"
            aria-label="Tag filter"
            placeholder="Exact tag (e.g. AI)"
            value={tag}
            onChange={(e) => { setTag(e.target.value); setPage(1); }}
            className="rounded-xl border border-white/5 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-brand-blue/30"
          />
          <select
            aria-label="Format filter"
            value={format}
            onChange={(e) => { setFormat(e.target.value as typeof format); setPage(1); }}
            className="rounded-xl border border-white/10 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-brand-blue/40"
          >
            <option value="">All formats</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
            <option value="hybrid">Hybrid</option>
          </select>
          <select
            aria-label="Difficulty filter"
            value={difficulty}
            onChange={(e) => { setDifficulty(e.target.value as typeof difficulty); setPage(1); }}
            className="rounded-xl border border-white/10 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-brand-blue/40"
          >
            <option value="">All difficulties</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="all_levels">All levels</option>
          </select>
          <select
            aria-label="Sort results"
            value={sortBy}
            onChange={(e) => { setSortBy(e.target.value as NonNullable<SearchParams["sort_by"]>); setPage(1); }}
            className="rounded-xl border border-white/10 bg-[#070a13] px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-brand-blue/40"
          >
            <option value="start_date">Sort: Start date</option>
            <option value="registration_deadline">Sort: Deadline</option>
            <option value="published_at">Sort: Published</option>
            <option value="title">Sort: Title</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300">
            <input
              type="checkbox"
              checked={hasPrize}
              onChange={(e) => { setHasPrize(e.target.checked); setPage(1); }}
              className="rounded border-white/20 bg-[#070a13]"
            />
            Has prize pool only
          </label>
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple"
          >
            Clear filters
          </button>
        </div>
      </section>

      {/* Results */}
      {searchQuery.isPending && (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Loading search results">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-40 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />
          ))}
        </div>
      )}

      {searchQuery.isError && (
        <div role="alert" className="rounded-2xl border border-red-400/20 bg-red-950/20 p-8 text-center">
          <h2 className="font-semibold text-white">Search failed</h2>
          <p className="mt-2 text-sm text-slate-400">
            {(searchQuery.error as { message?: string })?.message || "Please try again shortly."}
          </p>
          <button
            type="button"
            onClick={() => void searchQuery.refetch()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-brand-blue/40"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
          </button>
        </div>
      )}

      {searchQuery.data && events.length === 0 && (
        <div role="status" className="rounded-2xl border border-white/5 bg-[#090e19] p-12 text-center">
          <h2 className="text-lg font-semibold text-white">No matching events found</h2>
          <p className="mt-2 text-sm text-slate-400">Try broadening your search terms or clearing filters.</p>
        </div>
      )}

      {searchQuery.data && events.length > 0 && (
        <section aria-label="Search results" className="space-y-4">
          <p className="text-xs text-slate-500">
            {pagination?.total ?? events.length} matching events · Engine: {searchQuery.data.engine} · Page {pagination?.page ?? page}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {events.map((ev) => (
              <article key={ev.id} className="flex flex-col rounded-2xl border border-white/5 bg-[#090e19] p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-brand-blue/20 bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-blue">
                    {ev.category}
                  </span>
                  <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    {ev.format}
                  </span>
                </div>
                <h2 className="mt-3 text-base font-bold text-white">{ev.title}</h2>
                {ev.description && <p className="mt-2 line-clamp-2 text-sm text-slate-400">{ev.description}</p>}
                <dl className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
                  {ev.start_date && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> {ev.start_date}
                    </span>
                  )}
                  {(ev.city || ev.venue) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {ev.city || ev.venue}
                    </span>
                  )}
                  {ev.prize_pool && (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" /> {ev.prize_pool}
                    </span>
                  )}
                </dl>
                <Link
                  href={`/events/${encodeURIComponent(ev.id)}`}
                  className="mt-4 inline-flex text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-purple"
                >
                  View details →
                </Link>
              </article>
            ))}
          </div>
          {pagination && (
            <nav className="flex items-center justify-between border-t border-white/5 pt-4" aria-label="Search pagination">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-slate-500">Page {pagination.page}</span>
              <button
                type="button"
                disabled={!pagination.has_next}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
