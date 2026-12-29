"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Compass, MapPin, Radio, RotateCw } from "lucide-react";
import { searchApi } from "@/services/api";

function formatTimestamp(value: string | null): string {
  if (!value) return "Recently";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "Recently";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(dt);
}

export default function RealTimeEventStream() {
  const feedQuery = useQuery({
    queryKey: ["search", "stream", "recent-published"],
    queryFn: () =>
      searchApi.events({
        sort_by: "published_at",
        sort_order: "desc",
        page_size: 12,
      }),
    refetchInterval: 60_000,
  });

  const items = feedQuery.data?.data ?? [];

  return (
    <div className="space-y-6 max-w-5xl">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-emerald">
            <Radio className="h-4 w-4" aria-hidden="true" /> PostgreSQL Opportunity Feed
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">Latest Published Opportunities</h1>
          <p className="mt-1 text-xs font-medium text-slate-400">
            Recently published HackTrack events ordered by publication time. Refreshes every 60 seconds with no simulated user activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void feedQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090e19] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-brand-blue/40"
          >
            <RotateCw className={`h-3.5 w-3.5 ${feedQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
          <Link
            href="/discover"
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-blue/40 bg-brand-blue/10 px-3 py-2 text-xs font-semibold text-brand-blue hover:bg-brand-blue/20"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" /> Discover All
          </Link>
        </div>
      </header>

      {feedQuery.isPending && (
        <div className="space-y-3" role="status" aria-label="Loading latest opportunities">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-white/5 bg-[#090e19]" />
          ))}
        </div>
      )}

      {feedQuery.isError && (
        <div role="alert" className="rounded-2xl border border-red-400/20 bg-red-950/20 p-6 text-center space-y-2">
          <h2 className="text-sm font-semibold text-white">Could not load the opportunity feed</h2>
          <p className="text-xs text-slate-400">
            {(feedQuery.error as { message?: string })?.message || "Search service is temporarily unavailable."}
          </p>
        </div>
      )}

      {feedQuery.data && items.length === 0 && (
        <div className="rounded-2xl border border-white/5 bg-[#090e19] p-8 text-center space-y-3">
          <h2 className="text-base font-bold text-white">No published opportunities yet</h2>
          <p className="text-xs text-slate-400">Submit a legitimate opportunity or run an authorized ingestion job to populate this feed.</p>
          <Link
            href="/submit"
            className="inline-flex rounded-lg border border-brand-blue/40 bg-brand-blue/10 px-4 py-2 text-xs font-semibold text-brand-blue hover:bg-brand-blue/20"
          >
            Submit an Opportunity
          </Link>
        </div>
      )}

      {items.length > 0 && (
        <ol className="space-y-3">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/events/${item.id}`}
                className="block rounded-2xl border border-white/5 bg-[#090e19] p-4 hover:border-brand-blue/30 transition-colors space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded border border-brand-blue/30 bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-blue">
                      {item.category}
                    </span>
                    <span className="inline-flex rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                      {item.format}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Published {formatTimestamp(item.published_at ?? item.created_at)}
                  </span>
                </div>
                <h2 className="text-sm font-bold text-white">{item.title}</h2>
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                  {item.organizer && <span>{item.organizer}</span>}
                  {(item.city || item.location) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      {item.city || item.location}
                    </span>
                  )}
                  {item.registration_deadline && (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      Deadline {formatTimestamp(item.registration_deadline)}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
