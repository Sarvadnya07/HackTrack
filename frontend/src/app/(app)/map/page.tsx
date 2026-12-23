"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { MapPin, List, X, Search, Calendar, AlertCircle } from "lucide-react";
import { useMapEvents, type MapDifficulty } from "@/hooks/useMapEvents";
import { eventsApi } from "@/services/api";
import { config } from "@/constants/config";
import type { EventApiRecord } from "@/types";

const EventMap = dynamic(
  () => import("@/components/map/EventMap").then((mod) => ({ default: mod.EventMap })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full rounded-2xl border border-white/5 bg-[#090e19] flex flex-col items-center justify-center p-8">
        <p className="text-sm text-slate-400">Loading map…</p>
      </div>
    ),
  }
);

const PAGE_SIZE = 50;
const DIFFICULTIES: readonly MapDifficulty[] = [
  "beginner",
  "intermediate",
  "advanced",
  "all_levels",
];

function asDifficulty(value: string): MapDifficulty | undefined {
  return DIFFICULTIES.includes(value as MapDifficulty) ? (value as MapDifficulty) : undefined;
}

export default function MapPage() {
  const {
    filters,
    updateViewport,
    updateFilters,
    clearFilters,
    selectedEventId,
    setSelectedEventId,
    mapQuery,
    isMapMode,
    setMode,
  } = useMapEvents();

  const [listEvents, setListEvents] = useState<EventApiRecord[]>([]);
  const [listTotal, setListTotal] = useState(0);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<Error | null>(null);

  const mapData = mapQuery.data;
  const mapEvents = mapData?.data ?? [];
  const mapTotal = mapData?.meta.total ?? 0;
  const unmappedCount = mapData?.meta.unmapped_count ?? 0;
  const truncated = mapData?.meta.truncated ?? false;
  const mapError = mapQuery.error instanceof Error ? mapQuery.error : null;

  const hasActiveFilters = Object.entries(filters).some(
    ([key, value]) => key !== "mode" && value !== "" && value !== null
  );

  // Fetch list view events (includes events without verified coordinates).
  useEffect(() => {
    if (isMapMode) return;
    let cancelled = false;
    setListLoading(true);
    setListError(null);

    const params: Parameters<typeof eventsApi.list>[0] = {
      page: 1,
      page_size: PAGE_SIZE,
    };
    if (filters.search) params.search = filters.search;
    if (filters.category) params.category = filters.category;
    if (filters.event_type) params.event_type = filters.event_type;
    if (filters.city) params.city = filters.city;
    if (filters.start_from) params.start_from = filters.start_from;
    if (filters.start_to) params.start_to = filters.start_to;
    const difficulty = asDifficulty(filters.difficulty);
    if (difficulty) params.difficulty = difficulty;

    eventsApi
      .list(params)
      .then((data) => {
        if (cancelled) return;
        setListEvents(data.data);
        setListTotal(data.pagination.total);
        setListLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err && typeof err === "object" && "message" in err && typeof err.message === "string"
            ? err.message
            : "Failed to load events";
        setListError(new Error(message));
        setListLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filters, isMapMode]);

  const onViewportChange = useCallback(
    (bounds: {
      west: number | null;
      south: number | null;
      east: number | null;
      north: number | null;
    }) => {
      updateViewport(bounds);
    },
    [updateViewport]
  );

  useEffect(() => {
    if (selectedEventId && !mapEvents.some((e) => e.event.id === selectedEventId)) {
      setSelectedEventId(null);
    }
  }, [selectedEventId, mapEvents, setSelectedEventId]);

  const emptyMapMessage =
    mapEvents.length === 0 && !mapQuery.isPending && !mapError
      ? unmappedCount > 0
        ? `No mapped events in the current view. ${unmappedCount} matching event(s) lack verified coordinates and remain available in List view.`
        : "No events match your filters."
      : null;

  return (
    <div className="min-h-screen bg-[#070a13] text-slate-200 flex flex-col">
      <nav className="sticky top-0 z-40 w-full border-b border-white/5 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link
            href="/discover"
            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" /> Back to Discover
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMode("map")}
              aria-pressed={isMapMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                isMapMode
                  ? "bg-brand-blue/10 text-brand-blue border border-brand-blue/20"
                  : "bg-white/5 text-slate-400 hover:text-white border border-white/10"
              }`}
              aria-label="Map view"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Map
            </button>
            <button
              type="button"
              onClick={() => setMode("list")}
              aria-pressed={!isMapMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                !isMapMode
                  ? "bg-brand-blue/10 text-brand-blue border border-brand-blue/20"
                  : "bg-white/5 text-slate-400 hover:text-white border border-white/10"
              }`}
              aria-label="List view"
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" /> List
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-red-400 hover:text-red-300 transition"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 flex flex-col gap-5">
        <section
          aria-label="Map filters"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-4"
        >
          <div className="relative w-full md:w-80">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"
              aria-hidden="true"
            />
            <label htmlFor="map-search" className="sr-only">
              Search events
            </label>
            <input
              id="map-search"
              type="text"
              placeholder="Search events by title or keyword..."
              value={filters.search}
              onChange={(e) => updateFilters({ search: e.target.value })}
              className="w-full pl-10 pr-4 py-2 bg-[#090f1d] border border-white/10 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/50 text-xs font-medium"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label htmlFor="map-city" className="sr-only">
              Filter by city
            </label>
            <input
              id="map-city"
              type="text"
              placeholder="City"
              value={filters.city}
              onChange={(e) => updateFilters({ city: e.target.value })}
              className="w-36 px-3 py-2 bg-[#090f1d] border border-white/10 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/50 text-xs font-medium"
            />
            <label htmlFor="map-difficulty" className="sr-only">
              Filter by difficulty
            </label>
            <select
              id="map-difficulty"
              value={filters.difficulty}
              onChange={(e) => updateFilters({ difficulty: e.target.value })}
              className="px-3 py-2 bg-[#090f1d] border border-white/10 rounded-xl text-slate-200 focus:outline-none focus:border-brand-blue/50 text-xs font-medium"
            >
              <option value="">All levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="all_levels">All Levels</option>
            </select>
          </div>
        </section>

        {isMapMode ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-[540px]">
            <div className="lg:col-span-8 flex flex-col gap-2 min-h-[420px]">
              <div className="relative flex-1 min-h-[420px]">
                <EventMap
                  events={mapEvents}
                  onViewportChange={onViewportChange}
                  onEventSelect={setSelectedEventId}
                  selectedEventId={selectedEventId}
                  loading={mapQuery.isPending}
                  error={mapError}
                />
                {emptyMapMessage && (
                  <div className="pointer-events-none absolute inset-x-4 bottom-10 flex justify-center">
                    <div className="rounded-xl border border-white/10 bg-[#090e19]/95 px-4 py-2.5 text-xs text-slate-300 shadow-lg">
                      {emptyMapMessage}
                    </div>
                  </div>
                )}
              </div>
              <p aria-label="Map attribution" className="text-[11px] text-slate-500">
                &copy;{" "}
                <a
                  href="https://openfreemap.org/"
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-slate-300"
                >
                  OpenFreeMap
                </a>{" "}
                &copy;{" "}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-slate-300"
                >
                  OpenStreetMap
                </a>{" "}
                contributors
              </p>
            </div>

            <aside className="lg:col-span-4 rounded-2xl p-5 border border-white/5 bg-[#090e19]/60 flex flex-col max-h-[600px]">
              <div className="space-y-1 pb-3 border-b border-white/5">
                <h1 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  Mapped Events
                </h1>
                <p className="text-[11px] text-slate-400">
                  {mapQuery.isPending
                    ? "Loading events…"
                    : `${mapEvents.length} shown of ${mapTotal} matching`}
                </p>
                {unmappedCount > 0 && (
                  <p className="text-[11px] text-amber-300">
                    {unmappedCount} matching event(s) have no verified coordinates.{" "}
                    <button
                      type="button"
                      onClick={() => setMode("list")}
                      className="underline hover:text-amber-200"
                    >
                      Switch to List view
                    </button>
                  </p>
                )}
                {truncated && (
                  <p className="text-[11px] text-slate-400">
                    Results capped at {config.map.resultCap}. Zoom in or add filters to narrow results.
                  </p>
                )}
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pt-4 pr-1">
                {mapError && (
                  <div className="rounded-xl border border-red-400/20 bg-red-950/20 p-3 text-xs text-red-200 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{mapError.message}</span>
                  </div>
                )}
                {mapEvents.map((item) => {
                  const isSelected = selectedEventId === item.event.id;
                  return (
                    <button
                      type="button"
                      key={item.event.id}
                      onClick={() => setSelectedEventId(item.event.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all space-y-1.5 ${
                        isSelected
                          ? "bg-brand-blue/10 border-brand-blue/40"
                          : "bg-[#090e19] border-white/5 hover:border-brand-blue/20"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                        <span className="px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                          {item.event.category}
                        </span>
                        <span className="text-slate-400">
                          {(item.location_precision ?? "city_approximate").replace("_", " ")}
                        </span>
                      </div>
                      <h2 className="text-xs font-bold text-slate-100">{item.event.title}</h2>
                      <p className="flex items-center gap-1 text-[11px] text-slate-400">
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{item.event.city ?? item.event.location ?? "Location not provided"}</span>
                      </p>
                      <div className="pt-1">
                        <Link
                          href={`/events/${encodeURIComponent(item.event.id)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[11px] font-semibold text-brand-blue hover:underline"
                        >
                          View details →
                        </Link>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        ) : (
          <section aria-label="Event list view" className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-sm font-bold text-white">All Matching Events</h1>
              <span className="text-xs text-slate-400">
                {listLoading ? "Loading…" : `${listTotal} total`}
              </span>
            </div>

            {listError && (
              <div className="rounded-xl border border-red-400/20 bg-red-950/20 p-4 text-sm text-red-200 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{listError.message}</span>
              </div>
            )}

            {!listLoading && !listError && listEvents.length === 0 && (
              <div className="rounded-2xl border border-white/5 bg-[#090e19] p-10 text-center text-sm text-slate-400">
                No events match your current filters.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {listEvents.map((event) => (
                <article
                  key={event.id}
                  className="rounded-2xl border border-white/5 bg-[#090e19] p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                    <span className="px-2 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/20 text-brand-blue">
                      {event.category}
                    </span>
                    <span className="text-slate-400">
                      {event.latitude !== null && event.longitude !== null ? "Mapped" : "No coordinates"}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-white">{event.title}</h2>
                  <p className="flex items-center gap-1.5 text-xs text-slate-400">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{event.city ?? event.location ?? "Location not provided"}</span>
                  </p>
                  {event.start_date && (
                    <p className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{new Date(event.start_date).toLocaleDateString()}</span>
                    </p>
                  )}
                  <Link
                    href={`/events/${encodeURIComponent(event.id)}`}
                    className="mt-auto pt-2 text-xs font-semibold text-brand-blue hover:underline"
                  >
                    View details →
                  </Link>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
