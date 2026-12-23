"use client";

import Link from "next/link";
import { ArrowRight, Compass, MapPin, Search, SlidersHorizontal, UserRound, ExternalLink } from "lucide-react";

const capabilities = [
  {
    icon: Search,
    title: "Search published events",
    description: "Find hackathons, workshops, competitions and conferences from published event listings.",
  },
  {
    icon: SlidersHorizontal,
    title: "Filter and sort results",
    description: "Filter by category, event type, city, difficulty and date, then sort and browse pages.",
  },
  {
    icon: MapPin,
    title: "Open event details",
    description: "Read dates, location, required skills, registration links and source links when provided.",
  },
  {
    icon: UserRound,
    title: "Keep a persistent profile",
    description: "Save your bio, college, city, links and skills to your HackTrack account.",
  },
];

export default function Home() {
  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex flex-col justify-center overflow-hidden py-12 md:py-24">
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-brand-blue/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/3 right-1/4 translate-x-1/2 translate-y-1/2 w-[400px] h-[400px] rounded-full bg-brand-purple/10 blur-[130px] pointer-events-none" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          <div className="lg:col-span-6 space-y-8 text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald text-xs font-semibold uppercase tracking-wider">
              <span className="h-2 w-2 rounded-full bg-brand-emerald" aria-hidden="true" />
              Developer event discovery
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] text-white">
              Find your next <span className="bg-gradient-to-r from-brand-blue via-brand-indigo to-brand-purple bg-clip-text text-transparent">developer</span> event
            </h1>

            <p className="text-slate-400 text-lg max-w-xl font-normal leading-relaxed">
              Discover hackathons, workshops, competitions and conferences. Search published listings by city, category, date and difficulty.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-brand-indigo via-brand-blue to-brand-blue/90 px-6 py-3.5 text-sm font-semibold tracking-wide text-white shadow-lg shadow-brand-indigo/25 hover:shadow-brand-indigo/35 transition-all duration-300 hover:translate-y-[-1px]"
              >
                <Compass className="h-4.5 w-4.5" />
                Explore Events
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/join"
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 backdrop-blur-sm px-6 py-3.5 text-sm font-semibold tracking-wide text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all duration-300 hover:translate-y-[-1px]"
              >
                <UserRound className="h-4.5 w-4.5 text-brand-purple" />
                Sign in or create account
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <section
              aria-label="Platform capabilities"
              className="rounded-3xl border border-white/5 bg-[#090f1d] p-6 shadow-2xl shadow-black/60 sm:p-8"
            >
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">What you can do</h2>
              <ul className="mt-6 space-y-4">
                {capabilities.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.title} className="flex items-start gap-3 rounded-2xl border border-white/5 bg-[#04060c] p-4">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-blue/20 bg-brand-blue/10 text-brand-blue">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-100">{item.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 flex items-center gap-1.5 text-xs text-slate-500">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Event details link to the original listing when a source URL is available.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
