"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Calendar, Compass, Layers, MapPin, RotateCw } from "lucide-react";
import { analyticsApi } from "@/services/api";
import type { AnalyticsCountBucket } from "@/types";

function BucketCard({
  title,
  icon,
  buckets,
  emptyLabel,
}: {
  title: string;
  icon: React.ReactNode;
  buckets: AnalyticsCountBucket[];
  emptyLabel: string;
}) {
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <section className="rounded-2xl border border-white/5 bg-[#090e19] p-5 space-y-4">
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
        {icon} {title}
      </h2>
      {buckets.length === 0 ? (
        <p className="text-xs text-slate-500">{emptyLabel}</p>
      ) : (
        <ul className="space-y-3">
          {buckets.map((bucket) => {
            const pct = Math.max(4, Math.round((bucket.count / maxCount) * 100));
            return (
              <li key={bucket.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{bucket.label}</span>
                  <span className="font-mono font-bold text-brand-blue">{bucket.count}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                  <div className="h-full rounded-full bg-brand-blue/80" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function Rankings() {
  const overviewQuery = useQuery({
    queryKey: ["analytics", "overview"],
    queryFn: () => analyticsApi.overview(),
  });

  const data = overviewQuery.data;

  return (
    <div className="space-y-6 max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-blue">
            <BarChart3 className="h-4 w-4" aria-hidden="true" /> Live Ecosystem Metrics
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">Ecosystem Analytics</h1>
          <p className="mt-1 text-xs font-medium text-slate-400">
            Real PostgreSQL opportunity counts grouped by category, city, and format. There is no college leaderboard dataset yet — no fabricated rankings are shown.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void overviewQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090e19] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-brand-blue/40"
          >
            <RotateCw className={`h-3.5 w-3.5 ${overviewQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
          <Link
            href="/intelligence"
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-blue/40 bg-brand-blue/10 px-3 py-2 text-xs font-semibold text-brand-blue hover:bg-brand-blue/20"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" /> Search Explorer
          </Link>
        </div>
      </header>

      {overviewQuery.isPending && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3" role="status" aria-label="Loading ecosystem metrics">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-white/5 bg-[#090e19]" />
          ))}
        </div>
      )}

      {overviewQuery.isError && (
        <div role="alert" className="rounded-2xl border border-red-400/20 bg-red-950/20 p-6 text-center space-y-2">
          <h2 className="text-sm font-semibold text-white">Could not load ecosystem metrics</h2>
          <p className="text-xs text-slate-400">
            {(overviewQuery.error as { message?: string })?.message || "Analytics service is temporarily unavailable."}
          </p>
        </div>
      )}

      {data && (
        <>
          <section aria-label="Ecosystem summary totals" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Published Opportunities</p>
              <p className="mt-2 text-3xl font-extrabold text-brand-emerald">{data.published_events}</p>
            </div>
            <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Tracked Records</p>
              <p className="mt-2 text-3xl font-extrabold text-white">{data.total_events}</p>
            </div>
            <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Deadlines (Next 7 Days)
              </p>
              <p className="mt-2 text-3xl font-extrabold text-amber-300">{data.upcoming_deadlines_7d}</p>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <BucketCard
              title="Top Categories"
              icon={<Layers className="h-4 w-4 text-brand-blue" aria-hidden="true" />}
              buckets={data.events_by_category}
              emptyLabel="No published categories yet."
            />
            <BucketCard
              title="Top Cities"
              icon={<MapPin className="h-4 w-4 text-brand-emerald" aria-hidden="true" />}
              buckets={data.events_by_city}
              emptyLabel="No city-tagged events published yet."
            />
            <BucketCard
              title="Formats"
              icon={<BarChart3 className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
              buckets={data.events_by_format}
              emptyLabel="No format distribution available yet."
            />
          </div>

          <p className="text-[11px] text-slate-500">
            Computed directly from PostgreSQL at {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.computed_at))}.
          </p>
        </>
      )}
    </div>
  );
}
