"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, Calendar, MapPin, RotateCw, Search } from "lucide-react";
import { searchApi } from "@/services/api";

function formatDate(value: string | null): string {
  if (!value) return "Date TBA";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "Date TBA";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(dt);
}

export default function InternshipPlacementPortal() {
  const [inputQuery, setInputQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(inputQuery.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [inputQuery]);

  const query = useQuery({
    queryKey: ["search", "internships", debouncedQuery],
    queryFn: () =>
      searchApi.events({
        event_type: "internship",
        q: debouncedQuery || undefined,
        page_size: 24,
      }),
  });

  const items = query.data?.data ?? [];

  return (
    <div className="space-y-6 max-w-6xl">
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-brand-blue" aria-hidden="true" />
            Internships &amp; Placements
          </h1>
          <p className="text-xs font-semibold text-slate-400 tracking-wide">
            Live PostgreSQL-backed search for published internship opportunities.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search internships"
            placeholder="Search internships..."
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[#090f1d] border border-white/10 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-blue/40 text-xs font-semibold"
          />
        </div>
      </section>

      {query.isPending && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" role="status" aria-label="Loading internships">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl border border-white/5 bg-[#090e19]" />
          ))}
        </div>
      )}

      {query.isError && (
        <div role="alert" className="rounded-2xl border border-red-400/20 bg-red-950/20 p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-white">Could not load internships</p>
          <p className="text-xs text-slate-400">
            {(query.error as { message?: string })?.message || "Search service is temporarily unavailable."}
          </p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090e19] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-brand-blue/40"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {query.data && items.length === 0 && (
        <div className="rounded-2xl border border-white/5 bg-[#090e19] p-8 text-center space-y-3">
          <Briefcase className="h-8 w-8 text-slate-500 mx-auto" aria-hidden="true" />
          <h2 className="text-base font-bold text-white">No published internships found</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {debouncedQuery
              ? `No internship listings matched "${debouncedQuery}".`
              : "No internship listings are currently published in the database. HackTrack never displays fabricated job openings."}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/discover"
              className="rounded-lg border border-brand-blue/40 bg-brand-blue/10 px-4 py-2 text-xs font-semibold text-brand-blue hover:bg-brand-blue/20"
            >
              Browse All Opportunities
            </Link>
            <Link
              href="/submit"
              className="rounded-lg border border-white/10 bg-[#070a13] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-white/25"
            >
              Submit an Opportunity
            </Link>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/events/${item.id}`}
              className="group rounded-2xl border border-white/5 bg-[#090e19] p-5 hover:border-brand-blue/30 transition-colors flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex rounded border border-brand-blue/30 bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-blue">
                  {item.format}
                </span>
                {item.prize_pool && (
                  <span className="text-[11px] font-semibold text-brand-emerald">{item.prize_pool}</span>
                )}
              </div>
              <div>
                <h2 className="text-sm font-bold text-white group-hover:text-brand-blue transition-colors line-clamp-2">
                  {item.title}
                </h2>
                {item.organizer && (
                  <p className="mt-1 text-xs text-slate-400">{item.organizer}</p>
                )}
              </div>
              <div className="mt-auto flex flex-wrap gap-3 text-[11px] text-slate-400 pt-2 border-t border-white/5">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  {formatDate(item.registration_deadline ?? item.start_date)}
                </span>
                {(item.city || item.location) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    {item.city || item.location}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
