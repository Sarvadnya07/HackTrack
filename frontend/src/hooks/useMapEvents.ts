"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { eventsApi } from "@/services/api";
import type { EventApiRecord, MapResponse } from "@/types";

const DEBOUNCE_MS = 300;
const DEFAULT_LIMIT = 200;

export type MapDifficulty = NonNullable<EventApiRecord["difficulty"]>;

const VALID_DIFFICULTIES = new Set<MapDifficulty>([
  "beginner",
  "intermediate",
  "advanced",
  "all_levels",
]);

function asDifficulty(value: string): MapDifficulty | undefined {
  return VALID_DIFFICULTIES.has(value as MapDifficulty) ? (value as MapDifficulty) : undefined;
}

export interface MapFilters {
  search: string;
  category: string;
  event_type: string;
  city: string;
  difficulty: string;
  start_from: string;
  start_to: string;
  mode: "map" | "list";
}

export interface MapViewport {
  west: number | null;
  south: number | null;
  east: number | null;
  north: number | null;
}

const EMPTY_FILTERS: MapFilters = {
  search: "",
  category: "",
  event_type: "",
  city: "",
  difficulty: "",
  start_from: "",
  start_to: "",
  mode: "map",
};

function parseFilters(searchParams: URLSearchParams): MapFilters {
  const rawMode = searchParams.get("mode");
  return {
    search: searchParams.get("search") ?? "",
    category: searchParams.get("category") ?? "",
    event_type: searchParams.get("event_type") ?? "",
    city: searchParams.get("city") ?? "",
    difficulty: searchParams.get("difficulty") ?? "",
    start_from: searchParams.get("start_from") ?? "",
    start_to: searchParams.get("start_to") ?? "",
    mode: rawMode === "list" ? "list" : "map",
  };
}

export function useMapEvents() {
  const router = useRouter();
  const pathname = usePathname() ?? "/map";
  const searchParams = useSearchParams();
  const serialized = searchParams?.toString() ?? "";

  const [viewport, setViewport] = useState<MapViewport>({
    west: null, south: null, east: null, north: null,
  });
  const [filters, setFilters] = useState<MapFilters>(() =>
    parseFilters(new URLSearchParams(serialized))
  );
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const requestedQueryRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync filters from URL when external navigation changes query params.
  useEffect(() => {
    if (requestedQueryRef.current === serialized) {
      requestedQueryRef.current = null;
      return;
    }
    requestedQueryRef.current = null;
    setFilters(parseFilters(new URLSearchParams(serialized)));
  }, [serialized]);

  // Cleanup pending viewport debounce timer on unmount.
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Build map query params from filters + viewport.
  const mapParams = useMemo(() => {
    const p: Parameters<typeof eventsApi.map>[0] = { limit: DEFAULT_LIMIT };
    if (filters.search) p.search = filters.search;
    if (filters.category) p.category = filters.category;
    if (filters.event_type) p.event_type = filters.event_type;
    if (filters.city) p.city = filters.city;
    if (filters.start_from) p.start_from = filters.start_from;
    if (filters.start_to) p.start_to = filters.start_to;
    const difficulty = asDifficulty(filters.difficulty);
    if (difficulty) p.difficulty = difficulty;
    if (
      viewport.west !== null &&
      viewport.south !== null &&
      viewport.east !== null &&
      viewport.north !== null
    ) {
      p.west = viewport.west;
      p.south = viewport.south;
      p.east = viewport.east;
      p.north = viewport.north;
    }
    return p;
  }, [filters, viewport]);

  const query = useQuery<MapResponse>({
    queryKey: ["events", "map", mapParams],
    queryFn: (): Promise<MapResponse> => eventsApi.map(mapParams),
    enabled: filters.mode === "map",
  });

  // Debounced viewport updates -> replace URL bounds while preserving active filters.
  const updateViewport = useCallback((next: MapViewport) => {
    setViewport(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const qs = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) {
        if (value !== "" && value !== null) qs.set(key, value);
      }
      if (
        next.west !== null &&
        next.south !== null &&
        next.east !== null &&
        next.north !== null
      ) {
        qs.set("west", String(next.west));
        qs.set("south", String(next.south));
        qs.set("east", String(next.east));
        qs.set("north", String(next.north));
      }
      requestedQueryRef.current = qs.toString();
      const target = pathname ?? "/map";
      const suffix = qs.toString();
      router.replace(suffix ? `${target}?${suffix}` : target, { scroll: false });
    }, DEBOUNCE_MS);
  }, [filters, pathname, router]);

  // Update URL filters.
  const updateFilters = useCallback((changes: Partial<MapFilters>) => {
    const next = { ...filters, ...changes };
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value !== "" && value !== null) qs.set(key, value);
    }
    requestedQueryRef.current = qs.toString();
    const target = pathname ?? "/map";
    const suffix = qs.toString();
    router.replace(suffix ? `${target}?${suffix}` : target, { scroll: false });
    setFilters(next);
  }, [filters, pathname, router]);

  const clearFilters = useCallback(() => {
    const target = pathname ?? "/map";
    requestedQueryRef.current = "";
    router.replace(target, { scroll: false });
    setFilters(EMPTY_FILTERS);
    setViewport({ west: null, south: null, east: null, north: null });
  }, [pathname, router]);

  return {
    filters,
    viewport,
    updateViewport,
    updateFilters,
    clearFilters,
    selectedEventId,
    setSelectedEventId,
    mapQuery: query,
    isMapMode: filters.mode === "map",
    setMode: (mode: "map" | "list") => updateFilters({ mode }),
  };
}
