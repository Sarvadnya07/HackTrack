"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, RotateCw } from "lucide-react";
import { submissionsApi } from "@/services/api";
import type { EventSubmissionCreatePayload, SubmissionStatus } from "@/types";

function statusBadge(status: SubmissionStatus): string {
  if (status === "approved") return "border-brand-emerald/30 bg-brand-emerald/10 text-brand-emerald";
  if (status === "rejected") return "border-red-500/30 bg-red-950/30 text-red-300";
  if (status === "changes_requested") return "border-amber-400/30 bg-amber-500/10 text-amber-300";
  return "border-brand-blue/30 bg-brand-blue/10 text-brand-blue";
}

export default function SubmitEventPage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [organizer, setOrganizer] = useState("");
  const [category, setCategory] = useState("Hackathon");
  const [format, setFormat] = useState<"online" | "offline" | "hybrid">("online");
  const [city, setCity] = useState("");
  const [venue, setVenue] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [registrationUrl, setRegistrationUrl] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [prizePool, setPrizePool] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const mineQuery = useQuery({
    queryKey: ["submissions", "mine"],
    queryFn: () => submissionsApi.mine(),
  });

  const createMutation = useMutation({
    mutationFn: (payload: EventSubmissionCreatePayload) => submissionsApi.create(payload),
    onSuccess: () => {
      setSuccessMsg("Event submitted for moderator review. It will not appear publicly until approved.");
      setFormError(null);
      setTitle("");
      setOrganizer("");
      setCity("");
      setVenue("");
      setStartDate("");
      setEndDate("");
      setRegistrationUrl("");
      setSourceUrl("");
      setPrizePool("");
      setEligibility("");
      setDescription("");
      void queryClient.invalidateQueries({ queryKey: ["submissions", "mine"] });
    },
    onError: (err: { message?: string }) => {
      setFormError(err?.message || "Could not submit event.");
      setSuccessMsg(null);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);
    if (!title.trim()) {
      setFormError("Event title is required.");
      return;
    }
    createMutation.mutate({
      title: title.trim(),
      organizer: organizer.trim() || null,
      category: category.trim() || "Hackathon",
      format,
      city: city.trim() || null,
      venue: venue.trim() || null,
      start_date: startDate || null,
      end_date: endDate || null,
      registration_url: registrationUrl.trim() || null,
      source_url: sourceUrl.trim() || null,
      prize_pool: prizePool.trim() || null,
      eligibility: eligibility.trim() || null,
      description: description.trim() || null,
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12">
      <header className="border-b border-white/5 pb-5">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-brand-blue">
          <PlusCircle className="h-4 w-4" aria-hidden="true" /> Community Intake
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white">Submit an Event</h1>
        <p className="mt-1 text-sm text-slate-400">
          Share hackathons, workshops, or competitions (including Devpost/Unstop/college listings). All submissions are reviewed by an administrator before publishing.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-white/5 bg-[#090e19] p-6">
        {formError && (
          <div role="alert" className="rounded-lg border border-red-400/20 bg-red-950/20 p-3 text-xs text-red-300">
            {formError}
          </div>
        )}
        {successMsg && (
          <div role="status" className="rounded-lg border border-brand-emerald/30 bg-brand-emerald/10 p-3 text-xs text-brand-emerald">
            {successMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-semibold text-slate-300 sm:col-span-2">
            Title *
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            Organizer
            <input
              type="text"
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            Category *
            <input
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as typeof format)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            >
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            City
            <input
              type="text"
              placeholder="e.g. Pune"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            Start date
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            End date
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            Registration URL
            <input
              type="url"
              placeholder="https://..."
              value={registrationUrl}
              onChange={(e) => setRegistrationUrl(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            Official Source URL
            <input
              type="url"
              placeholder="https://..."
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            Prize pool
            <input
              type="text"
              placeholder="e.g. INR 50,000"
              value={prizePool}
              onChange={(e) => setPrizePool(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            Eligibility
            <input
              type="text"
              placeholder="e.g. College students"
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300 sm:col-span-2">
            Venue
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300 sm:col-span-2">
            Description
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#070a13] px-3 py-2 text-sm text-white outline-none focus:border-brand-blue/40"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-xl bg-brand-blue px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
        >
          {createMutation.isPending ? "Submitting…" : "Submit for review"}
        </button>
      </form>

      <section aria-label="My submissions" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">My Submissions</h2>
          <button
            type="button"
            onClick={() => void mineQuery.refetch()}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
          </button>
        </div>

        {mineQuery.isPending && <p className="text-sm text-slate-500">Loading your submissions…</p>}
        {mineQuery.data && mineQuery.data.data.length === 0 && (
          <p className="text-sm text-slate-500">You have not submitted any events yet.</p>
        )}
        {mineQuery.data && mineQuery.data.data.length > 0 && (
          <ul className="space-y-3">
            {mineQuery.data.data.map((sub) => (
              <li key={sub.id} className="rounded-2xl border border-white/5 bg-[#090e19] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">{sub.title}</h3>
                  <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${statusBadge(sub.status)}`}>
                    {sub.status.replace("_", " ")}
                  </span>
                </div>
                {sub.moderation_note && (
                  <p className="mt-2 text-xs text-amber-300">Moderator note: {sub.moderation_note}</p>
                )}
                {sub.published_event_id && (
                  <Link
                    href={`/events/${encodeURIComponent(sub.published_event_id)}`}
                    className="mt-2 inline-flex text-xs font-semibold text-brand-blue hover:underline"
                  >
                    View published event →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
