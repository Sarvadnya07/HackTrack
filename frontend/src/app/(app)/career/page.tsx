"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Compass, Sparkles, UserCheck } from "lucide-react";
import { recommendationsApi, userApi } from "@/services/api";

export default function CareerAI() {
  const userQuery = useQuery({
    queryKey: ["users", "me"],
    queryFn: () => userApi.me(),
    retry: false,
  });

  const recsQuery = useQuery({
    queryKey: ["recommendations", "career-summary"],
    queryFn: () => recommendationsApi.list({ page: 1, page_size: 6 }),
    enabled: userQuery.isSuccess,
    retry: false,
  });

  const user = userQuery.data;
  const recs = recsQuery.data?.data ?? [];

  return (
    <div className="space-y-6 max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-blue">
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Profile-Backed Matching
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">Career Intelligence</h1>
          <p className="mt-1 text-xs font-medium text-slate-400">
            Real skills from your profile paired with rule-based PostgreSQL opportunity matches. Automated ML resume scoring is not yet implemented.
          </p>
        </div>
        <Link
          href="/profile"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090e19] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-brand-blue/40"
        >
          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" /> Edit Skills
        </Link>
      </header>

      {userQuery.isPending && (
        <div className="h-32 animate-pulse rounded-2xl border border-white/5 bg-[#090e19]" role="status" aria-label="Loading career profile" />
      )}

      {userQuery.isError && (
        <section className="rounded-2xl border border-white/5 bg-[#090e19] p-6 text-center space-y-3">
          <h2 className="text-base font-bold text-white">Sign in to view personalized career matches</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            HackTrack matches opportunities against your saved skills, city, and profile. Sign in or browse public opportunities directly.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Link
              href="/join"
              className="rounded-lg bg-brand-blue px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue/90"
            >
              Sign In
            </Link>
            <Link
              href="/discover"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#070a13] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-white/25"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" /> Discover Events
            </Link>
          </div>
        </section>
      )}

      {user && (
        <>
          <section className="rounded-2xl border border-white/5 bg-[#090e19] p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Your Profile Skills</h2>
            {user.skills.length === 0 ? (
              <p className="text-xs text-slate-400">
                No skills listed yet.{" "}
                <Link href="/profile" className="text-brand-blue underline">
                  Add skills to your profile
                </Link>{" "}
                to improve recommendation relevance.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {user.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg border border-brand-blue/30 bg-brand-blue/10 px-2.5 py-1 text-xs font-medium text-brand-blue"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/5 bg-[#090e19] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Top Matched Opportunities</h2>
              <Link href="/recommendations" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue hover:underline">
                View all <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
            {recsQuery.isPending && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2" role="status" aria-label="Loading recommendations">
                {[0, 1].map((i) => (
                  <div key={i} className="h-24 animate-pulse rounded-xl bg-white/[0.03]" />
                ))}
              </div>
            )}
            {recsQuery.isError && (
              <p role="alert" className="text-xs text-red-300">
                {(recsQuery.error as { message?: string })?.message || "Recommendations could not be loaded."}
              </p>
            )}
            {recsQuery.data && recs.length === 0 && (
              <p className="text-xs text-slate-400">No published recommendations match your profile yet.</p>
            )}
            {recs.length > 0 && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {recs.map((rec) => (
                  <Link
                    key={rec.event.id}
                    href={`/events/${rec.event.id}`}
                    className="rounded-xl border border-white/5 bg-[#070a13] p-4 hover:border-brand-blue/30 transition-colors space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-white line-clamp-1">{rec.event.title}</h3>
                      <span className="shrink-0 rounded border border-brand-emerald/30 bg-brand-emerald/10 px-2 py-0.5 font-mono text-[10px] font-bold text-brand-emerald">
                        Score {Math.round(rec.relevance_score)}
                      </span>
                    </div>
                    {rec.reasons.length > 0 && (
                      <p className="text-xs text-slate-400 line-clamp-2">
                        {rec.reasons.map((r) => r.label).join(" · ")}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
