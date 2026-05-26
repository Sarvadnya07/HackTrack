"use client";

// ─────────────────────────────────────────────────────────────
// HackTrack — useApi Hook
// Generic data-fetching hook with loading/error/data state.
// ─────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useRef } from "react";
import type { ApiResponse, LoadingState } from "@/types";

interface UseApiState<T> {
  data: T | null;
  status: LoadingState;
  error: string | null;
  refetch: () => void;
}

export function useApi<T>(
  fetcher: () => Promise<ApiResponse<T>>,
  deps: unknown[] = []
): UseApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<LoadingState>("idle");
  const [error, setError] = useState<string | null>(null);
  // Use ref to avoid including fetcher in deps (would cause infinite loops)
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const execute = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const res = await fetcherRef.current();
      setData(res.data);
      setStatus("success");
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e?.message ?? "Unknown error occurred");
      setStatus("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    execute();
  }, [execute]);

  return { data, status, error, refetch: execute };
}
