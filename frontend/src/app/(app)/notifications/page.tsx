"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, RotateCw, SlidersHorizontal, Trash2 } from "lucide-react";
import { notificationsApi } from "@/services/api";
import type { NotificationApiRecord, NotificationPreferences, NotificationPriority } from "@/types";

const notificationKeys = {
  all: ["notifications"] as const,
  list: (filters: { priority?: NotificationPriority; is_read?: boolean }) =>
    ["notifications", "list", filters] as const,
};

function priorityBadge(priority: NotificationPriority): string {
  if (priority === "high") return "border-red-500/30 bg-red-950/30 text-red-300";
  if (priority === "low") return "border-white/10 bg-white/5 text-slate-400";
  return "border-brand-blue/20 bg-brand-blue/10 text-brand-blue";
}

function formatCreatedAt(value: string): string {
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "Unknown time";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(dt);
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [priority, setPriority] = useState<NotificationPriority | "all">("all");
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");

  const queryFilters = {
    priority: priority === "all" ? undefined : priority,
    is_read: readFilter === "all" ? undefined : readFilter === "read",
  };

  const notificationsQuery = useQuery({
    queryKey: notificationKeys.list(queryFilters),
    queryFn: () => notificationsApi.list({ ...queryFilters, page: 1, page_size: 50 }),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.remove(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });

  const prefsQuery = useQuery({
    queryKey: ["notifications", "preferences"],
    queryFn: () => notificationsApi.getPreferences(),
  });

  const updatePrefsMutation = useMutation({
    mutationFn: (patch: Partial<NotificationPreferences>) => notificationsApi.updatePreferences(patch),
    onSuccess: (next) => queryClient.setQueryData(["notifications", "preferences"], next),
  });

  const items: NotificationApiRecord[] = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.unread_count ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/5 pb-5">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-brand-blue">
            <Bell className="h-4 w-4" aria-hidden="true" /> Persistent Alerts
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white">Notifications</h1>
          <p className="mt-1 text-sm text-slate-400">
            {notificationsQuery.data
              ? `${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"}`
              : "Account notifications stored in PostgreSQL."}
          </p>
        </div>

        <button
          type="button"
          disabled={unreadCount === 0 || markAllReadMutation.isPending}
          onClick={() => markAllReadMutation.mutate()}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#090e19] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-brand-blue/40 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          Mark all read
        </button>
      </header>

      <section aria-label="Notification filters" className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-white/5 bg-[#090e19] p-1">
          {(["all", "unread", "read"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setReadFilter(value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                readFilter === value
                  ? "bg-brand-blue/15 text-brand-blue"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-white/5 bg-[#090e19] p-1">
          {(["all", "high", "normal", "low"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setPriority(value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                priority === value
                  ? "bg-brand-blue/15 text-brand-blue"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {value === "all" ? "All priorities" : value}
            </button>
          ))}
        </div>
      </section>

      {notificationsQuery.isPending && (
        <div className="space-y-3" role="status" aria-label="Loading notifications">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-24 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />
          ))}
        </div>
      )}

      {notificationsQuery.isError && (
        <div role="alert" className="rounded-2xl border border-red-400/20 bg-red-950/20 p-8 text-center">
          <h2 className="text-base font-semibold text-white">Notifications could not be loaded</h2>
          <p className="mt-2 text-sm text-slate-400">
            {(notificationsQuery.error as { message?: string })?.message || "Please try again shortly."}
          </p>
          <button
            type="button"
            onClick={() => void notificationsQuery.refetch()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-brand-blue/40"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
          </button>
        </div>
      )}

      {notificationsQuery.data && items.length === 0 && (
        <div role="status" className="rounded-2xl border border-white/5 bg-[#090e19] px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-white">No notifications to show</h2>
          <p className="mt-2 text-sm text-slate-400">
            {readFilter === "all" && priority === "all"
              ? "You are all caught up. Real deadline and account alerts will appear here."
              : "No notifications match the selected filters."}
          </p>
          <Link
            href="/discover"
            className="mt-5 inline-flex rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white"
          >
            Discover events
          </Link>
        </div>
      )}

      {items.length > 0 && (
        <ul className="space-y-3" aria-label="Notification list">
          {items.map((item) => (
            <li
              key={item.id}
              className={`rounded-2xl border p-5 transition ${
                item.is_read
                  ? "border-white/5 bg-[#090e19]/60 opacity-80"
                  : "border-brand-blue/20 bg-[#090e19]"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${priorityBadge(item.priority)}`}>
                      {item.priority}
                    </span>
                    <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                      {item.type}
                    </span>
                    {!item.is_read && (
                      <span className="h-2 w-2 rounded-full bg-brand-blue" aria-label="Unread" />
                    )}
                    <span className="text-xs text-slate-500">{formatCreatedAt(item.created_at)}</span>
                  </div>
                  <h2 className="text-base font-bold text-white">{item.title}</h2>
                  <p className="text-sm leading-relaxed text-slate-400">{item.message}</p>
                  {item.related_event_id && (
                    <Link
                      href={`/events/${encodeURIComponent(item.related_event_id)}`}
                      className="inline-flex text-xs font-semibold text-brand-blue hover:underline"
                    >
                      View related event →
                    </Link>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!item.is_read && (
                    <button
                      type="button"
                      aria-label={`Mark "${item.title}" as read`}
                      disabled={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-brand-blue/40 hover:text-white"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" /> Read
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete "${item.title}"`}
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:border-red-400/40 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Notification Preferences */}
      {prefsQuery.data && (
        <section aria-label="Notification preferences" className="rounded-2xl border border-white/5 bg-[#090e19] p-5">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <SlidersHorizontal className="h-4 w-4 text-brand-blue" aria-hidden="true" />
            Alert Preferences
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {(
              [
                ["deadline_reminders", "Deadline reminders"],
                ["new_recommendations", "New recommendations"],
                ["saved_event_updates", "Saved event updates"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#070a13] px-3.5 py-2.5 text-xs font-semibold text-slate-300">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={prefsQuery.data[key]}
                  disabled={updatePrefsMutation.isPending}
                  onChange={(e) => updatePrefsMutation.mutate({ [key]: e.target.checked })}
                />
              </label>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
