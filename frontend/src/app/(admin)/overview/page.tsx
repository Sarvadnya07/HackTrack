"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Clock, Database, Play, RotateCw, Server, ShieldCheck, Users } from "lucide-react";
import { adminApi, analyticsApi, getSourceCatalog, submissionsApi } from "@/services/api";
import type { JobRunSummary } from "@/types";

function statusClass(status: string): string {
  if (status === "succeeded") return "border-brand-emerald/30 bg-brand-emerald/10 text-brand-emerald";
  if (status === "running") return "border-brand-blue/30 bg-brand-blue/10 text-brand-blue";
  if (status === "timed_out") return "border-amber-400/30 bg-amber-500/10 text-amber-300";
  return "border-red-500/30 bg-red-950/30 text-red-300";
}

function policyStatusClass(status: string): string {
  if (status === "approved") return "border-brand-emerald/30 bg-brand-emerald/10 text-brand-emerald";
  if (status === "opt_in") return "border-brand-blue/30 bg-brand-blue/10 text-brand-blue";
  if (status === "requires_permission") return "border-amber-400/30 bg-amber-500/10 text-amber-300";
  if (status === "blocked") return "border-red-500/30 bg-red-950/30 text-red-300";
  return "border-white/10 bg-white/5 text-slate-300";
}

function latestRunForSource(sourceName: string, runs: JobRunSummary[]): JobRunSummary | null {
  const targetJobName = sourceName === "ics_feed" ? "ingest_ics_feeds" : `ingest_${sourceName}`;
  let latest: JobRunSummary | null = null;
  let latestTime = -Infinity;

  for (const run of runs) {
    if (run.job_name !== targetJobName) continue;
    const t = new Date(run.started_at).getTime();
    const score = Number.isNaN(t) ? -Infinity : t;
    if (!latest || score > latestTime) {
      latest = run;
      latestTime = score;
    }
  }

  return latest;
}

function formatTs(value: string | null): string {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(dt);
}

export default function AdminOverviewPage() {
  const queryClient = useQueryClient();
  const opsQuery = useQuery({
    queryKey: ["analytics", "ops"],
    queryFn: () => analyticsApi.ops(),
  });

  const overviewQuery = useQuery({
    queryKey: ["analytics", "overview"],
    queryFn: () => analyticsApi.overview(),
  });

  const sourcesQuery = useQuery({
    queryKey: ["analytics", "sources"],
    queryFn: () => getSourceCatalog(),
  });

  const pendingSubsQuery = useQuery({
    queryKey: ["submissions", "admin", "pending"],
    queryFn: () => submissionsApi.listAdmin("pending"),
  });

  const auditLogsQuery = useQuery({
    queryKey: ["admin", "audit-logs"],
    queryFn: () => adminApi.auditLogs(20),
  });

  const usersQuery = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => adminApi.users(1, 20),
  });

  const jobsQuery = useQuery({
    queryKey: ["admin", "jobs"],
    queryFn: () => adminApi.jobs(),
  });

  const runJobMutation = useMutation({
    mutationFn: (jobName: string) => adminApi.runJob(jobName),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["analytics", "ops"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
      void queryClient.invalidateQueries({ queryKey: ["analytics", "overview"] });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: "approve" | "reject" | "request_changes"; note?: string }) =>
      submissionsApi.review(id, action, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["submissions", "admin"] });
      void queryClient.invalidateQueries({ queryKey: ["analytics", "overview"] });
    },
  });

  const ops = opsQuery.data;
  const overview = overviewQuery.data;
  const sources = sourcesQuery.data ?? [];
  const jobRuns = ops?.recent_job_runs ?? [];
  const activity = ops?.activity_counts_7d ?? [];
  const pendingSubs = pendingSubsQuery.data?.data ?? [];
  const auditLogs = auditLogsQuery.data?.data ?? [];
  const adminUsers = usersQuery.data?.data ?? [];
  const registeredJobs = jobsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-blue">
            <Server className="h-4 w-4" aria-hidden="true" /> Operations Control
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">Admin Ops Overview</h1>
          <p className="mt-1 text-xs font-medium text-slate-400">
            Live PostgreSQL job execution history, ingestion status, and 7-day activity metrics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void opsQuery.refetch();
            void overviewQuery.refetch();
            void sourcesQuery.refetch();
            void auditLogsQuery.refetch();
            void usersQuery.refetch();
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#090e19] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-brand-blue/40"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
        </button>
      </header>

      {/* Opportunity KPIs */}
      <section aria-label="Platform opportunity totals" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Database className="h-3.5 w-3.5" aria-hidden="true" /> Total Events
          </p>
          <p className="mt-2 text-3xl font-extrabold text-white">
            {overviewQuery.isPending ? "…" : overview ? overview.total_events : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Published Events</p>
          <p className="mt-2 text-3xl font-extrabold text-brand-emerald">
            {overviewQuery.isPending ? "…" : overview ? overview.published_events : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Deadlines (7 Days)
          </p>
          <p className="mt-2 text-3xl font-extrabold text-amber-300">
            {overviewQuery.isPending ? "…" : overview ? overview.upcoming_deadlines_7d : "—"}
          </p>
        </div>
      </section>

      {opsQuery.isError && (
        <div role="alert" className="rounded-2xl border border-red-400/20 bg-red-950/20 p-6 text-center">
          <h2 className="text-sm font-semibold text-white">Operational metrics could not be loaded</h2>
          <p className="mt-1 text-xs text-slate-400">
            {(opsQuery.error as { message?: string })?.message || "Admin access required or backend unavailable."}
          </p>
        </div>
      )}

      {/* Source Registry & Operations */}
      <section aria-label="Source registry and operations" className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Source Registry &amp; Operations</h2>
            <p className="mt-1 text-xs text-slate-500">
              Configured ingestion sources, policy status, freshness SLAs, and latest recorded job runs.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {sourcesQuery.data && (
              <span className="text-xs text-slate-500">{sources.length} sources</span>
            )}
            <button
              type="button"
              onClick={() => {
                void sourcesQuery.refetch();
                void opsQuery.refetch();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#070a13] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-brand-blue/40"
            >
              <RotateCw className={`h-3 w-3 ${sourcesQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        {sourcesQuery.isPending && (
          <div className="mt-4 space-y-2" role="status" aria-label="Loading source registry">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-white/[0.03]" />
            ))}
          </div>
        )}

        {sourcesQuery.isError && (
          <div role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-950/20 p-4 text-center">
            <p className="text-xs font-semibold text-white">Source catalog could not be loaded</p>
            <p className="mt-1 text-xs text-slate-400">
              {(sourcesQuery.error as { message?: string })?.message || "Admin access required or backend unavailable."}
            </p>
          </div>
        )}

        {sourcesQuery.data && sources.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">No ingestion sources registered yet.</p>
        )}

        {sources.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 text-slate-500">
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Source</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Policy</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Default</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Access</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Region</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">SLA</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Latest Run</th>
                  <th className="pb-2 font-semibold uppercase tracking-wider">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sources.map((source) => {
                  const latestRun = latestRunForSource(source.name, jobRuns);
                  return (
                    <tr key={source.name} className="align-top text-slate-300">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-white">{source.label}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">{source.name}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${policyStatusClass(source.policy_status)}`}>
                          {source.policy_status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            source.enabled_by_default
                              ? "border-brand-emerald/30 bg-brand-emerald/10 text-brand-emerald"
                              : "border-white/10 bg-white/5 text-slate-400"
                          }`}
                        >
                          {source.enabled_by_default ? "Enabled" : "Disabled"}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono text-[11px] text-slate-300">{source.source_type}</td>
                      <td className="py-3 pr-4 text-slate-300">{source.region}</td>
                      <td className="py-3 pr-4 font-mono text-slate-300">{source.freshness_sla_hours}h</td>
                      <td className="py-3 pr-4">
                        {latestRun ? (
                          <div className="space-y-1">
                            <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${statusClass(latestRun.status)}`}>
                              {latestRun.status}
                            </span>
                            <p className="text-[11px] text-slate-400">{formatTs(latestRun.started_at)}</p>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <p className="text-[11px] font-semibold text-slate-400">Never run</p>
                            <p className="text-[11px] text-slate-500">Unknown</p>
                          </div>
                        )}
                      </td>
                      <td className="max-w-xs py-3 text-[11px] leading-relaxed text-slate-400">
                        {source.access_notes || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Background Job Runs */}
      <section aria-label="Background job runs" className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Recent Background Job Runs</h2>
          {ops && <span className="text-xs text-slate-500">{jobRuns.length} recorded</span>}
        </div>

        {registeredJobs.length > 0 && (
          <div className="mt-4 rounded-xl border border-white/5 bg-[#070a13] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Manual Job Trigger</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {registeredJobs.map((jobName) => {
                const isRunningThis = runJobMutation.isPending && runJobMutation.variables === jobName;
                return (
                  <button
                    key={jobName}
                    type="button"
                    disabled={runJobMutation.isPending}
                    onClick={() => runJobMutation.mutate(jobName)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090e19] px-2.5 py-1.5 font-mono text-[11px] text-slate-200 hover:border-brand-blue/40 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3 text-brand-blue" aria-hidden="true" />
                    {isRunningThis ? `Running ${jobName}...` : jobName}
                  </button>
                );
              })}
            </div>
            {runJobMutation.isError && (
              <p role="alert" className="mt-2 text-xs text-red-300">
                {(runJobMutation.error as { message?: string })?.message || "Job execution failed."}
              </p>
            )}
            {runJobMutation.data && (
              <p role="status" className="mt-2 font-mono text-[11px] text-slate-300">
                Last run: <span className="text-white">{runJobMutation.data.job_name}</span> →{" "}
                <span className={runJobMutation.data.status === "succeeded" ? "text-brand-emerald" : "text-amber-300"}>
                  {runJobMutation.data.status}
                </span>
                {runJobMutation.data.duration_ms !== null ? ` (${runJobMutation.data.duration_ms} ms)` : ""}
              </p>
            )}
          </div>
        )}

        {opsQuery.isPending && (
          <div className="mt-4 space-y-2" role="status" aria-label="Loading job runs">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-white/[0.03]" />
            ))}
          </div>
        )}

        {ops && jobRuns.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">No background job runs recorded yet.</p>
        )}

        {jobRuns.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 text-slate-500">
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Job</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Status</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Attempts</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Duration</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Started</th>
                  <th className="pb-2 font-semibold uppercase tracking-wider">Summary / Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {jobRuns.map((run) => (
                  <tr key={run.id} className="text-slate-300">
                    <td className="py-2.5 pr-4 font-mono text-white">{run.job_name}</td>
                    <td className="py-2.5 pr-4">
                      <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${statusClass(run.status)}`}>
                        {run.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{run.attempts}</td>
                    <td className="py-2.5 pr-4 font-mono">{run.duration_ms !== null ? `${run.duration_ms} ms` : "—"}</td>
                    <td className="py-2.5 pr-4 text-slate-400">{formatTs(run.started_at)}</td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-400">
                      {run.error ? (
                        <span className="text-red-300">{run.error}</span>
                      ) : run.summary ? (
                        JSON.stringify(run.summary)
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Event Submission Moderation Queue */}
      <section aria-label="Pending event submissions" className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Event Submission Moderation Queue</h2>
          <span className="text-xs text-slate-500">{pendingSubs.length} pending</span>
        </div>
        {pendingSubsQuery.isPending && <p className="mt-3 text-xs text-slate-500">Loading submissions…</p>}
        {pendingSubsQuery.data && pendingSubs.length === 0 && (
          <p className="mt-3 text-sm text-slate-500">No pending community submissions.</p>
        )}
        {pendingSubs.length > 0 && (
          <ul className="mt-4 space-y-3">
            {pendingSubs.map((sub) => (
              <li key={sub.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#070a13] p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">{sub.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {sub.category} · {sub.format}{sub.city ? ` · ${sub.city}` : ""}{sub.organizer ? ` · ${sub.organizer}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={reviewMutation.isPending}
                    onClick={() => reviewMutation.mutate({ id: sub.id, action: "approve" })}
                    className="rounded-lg border border-brand-emerald/40 bg-brand-emerald/10 px-3 py-1.5 text-xs font-semibold text-brand-emerald hover:bg-brand-emerald/20 disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={reviewMutation.isPending}
                    onClick={() => reviewMutation.mutate({ id: sub.id, action: "request_changes", note: "Please provide more details." })}
                    className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    Request changes
                  </button>
                  <button
                    type="button"
                    disabled={reviewMutation.isPending}
                    onClick={() => reviewMutation.mutate({ id: sub.id, action: "reject", note: "Does not meet listing criteria." })}
                    className="rounded-lg border border-red-400/40 bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-950/50 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 7-Day Activity Breakdown */}
      <section aria-label="7-day activity counts" className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Activity className="h-4 w-4 text-brand-blue" aria-hidden="true" /> 7-Day Activity Events
        </h2>
        {ops && activity.length === 0 && (
          <p className="mt-3 text-sm text-slate-500">No activity events recorded in the last 7 days.</p>
        )}
        {activity.length > 0 && (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {activity.map((item) => (
              <li key={item.label} className="flex items-center justify-between rounded-xl border border-white/5 bg-[#070a13] px-3.5 py-2.5 text-xs">
                <span className="font-mono text-slate-300">{item.label}</span>
                <span className="font-bold text-brand-blue">{item.count}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Admin Audit Logs */}
      <section aria-label="Admin audit logs" className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <ShieldCheck className="h-4 w-4 text-brand-emerald" aria-hidden="true" /> Admin Audit Logs
          </h2>
          {auditLogsQuery.data && (
            <span className="text-xs text-slate-500">{auditLogsQuery.data.total} total</span>
          )}
        </div>
        {auditLogsQuery.isPending && (
          <div className="mt-3 space-y-2" role="status" aria-label="Loading audit logs">
            {[0, 1].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-white/[0.03]" />
            ))}
          </div>
        )}
        {auditLogsQuery.isError && (
          <p role="alert" className="mt-3 text-xs text-red-300">
            {(auditLogsQuery.error as { message?: string })?.message || "Audit logs could not be loaded."}
          </p>
        )}
        {auditLogsQuery.data && auditLogs.length === 0 && (
          <p className="mt-3 text-sm text-slate-500">No admin audit events recorded yet.</p>
        )}
        {auditLogs.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 text-slate-500">
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Action</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Actor</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Target</th>
                  <th className="pb-2 font-semibold uppercase tracking-wider">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {auditLogs.map((entry) => (
                  <tr key={entry.id} className="text-slate-300">
                    <td className="py-2.5 pr-4 font-mono text-white">{entry.action}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{entry.actor_label || "system"}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-400">
                      {entry.target_type}
                      {entry.target_id ? `:${entry.target_id.slice(0, 8)}` : ""}
                    </td>
                    <td className="py-2.5 text-slate-400">{formatTs(entry.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* User Directory */}
      <section aria-label="User directory" className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Users className="h-4 w-4 text-brand-blue" aria-hidden="true" /> User Directory
          </h2>
          {usersQuery.data && (
            <span className="text-xs text-slate-500">{usersQuery.data.total} accounts</span>
          )}
        </div>
        {usersQuery.isPending && (
          <div className="mt-3 space-y-2" role="status" aria-label="Loading users">
            {[0, 1].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-white/[0.03]" />
            ))}
          </div>
        )}
        {usersQuery.isError && (
          <p role="alert" className="mt-3 text-xs text-red-300">
            {(usersQuery.error as { message?: string })?.message || "User directory could not be loaded."}
          </p>
        )}
        {usersQuery.data && adminUsers.length === 0 && (
          <p className="mt-3 text-sm text-slate-500">No accounts found.</p>
        )}
        {adminUsers.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 text-slate-500">
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Name</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Email</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Role</th>
                  <th className="pb-2 pr-4 font-semibold uppercase tracking-wider">Status</th>
                  <th className="pb-2 font-semibold uppercase tracking-wider">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {adminUsers.map((account) => (
                  <tr key={account.id} className="text-slate-300">
                    <td className="py-2.5 pr-4 font-semibold text-white">{account.name}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-300">{account.email}</td>
                    <td className="py-2.5 pr-4">
                      <span className="inline-flex rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-200">
                        {account.role}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          account.is_active
                            ? "border-brand-emerald/30 bg-brand-emerald/10 text-brand-emerald"
                            : "border-red-500/30 bg-red-950/30 text-red-300"
                        }`}
                      >
                        {account.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-400">{formatTs(account.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
