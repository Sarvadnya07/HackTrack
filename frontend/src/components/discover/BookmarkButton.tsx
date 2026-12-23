"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, RotateCw } from "lucide-react";
import {
  useRemoveSavedEvent,
  useSaveSavedEvent,
  useSavedEventState,
} from "@/hooks/useSavedEvents";
import { useAppStore } from "@/store/useAppStore";

interface BookmarkButtonProps {
  eventId: string;
  eventTitle: string;
  /** New saves are allowed only for published events. Removal stays allowed. */
  saveAllowed?: boolean;
  variant?: "card" | "detail" | "list";
}

export function BookmarkButton({
  eventId,
  eventTitle,
  saveAllowed = true,
  variant = "card",
}: BookmarkButtonProps) {
  const router = useRouter();
  const isLoggedIn = useAppStore((state) => state.isLoggedIn);
  const { isSaved, isPending, isError, error, refetch } = useSavedEventState(eventId);
  const saveMutation = useSaveSavedEvent();
  const removeMutation = useRemoveSavedEvent();
  const [actionError, setActionError] = useState<string | null>(null);

  const pending = saveMutation.isPending || removeMutation.isPending;
  const cannotSave = !isSaved && !saveAllowed;
  const blocked = pending || (isLoggedIn && (isPending || isError)) || cannotSave;

  let ariaLabel: string;
  if (!isLoggedIn) ariaLabel = `Sign in to save ${eventTitle} to saved events`;
  else if (isPending) ariaLabel = `Checking saved state for ${eventTitle}`;
  else if (isError) ariaLabel = `Saved state unavailable for ${eventTitle}`;
  else if (cannotSave) ariaLabel = `${eventTitle} is not published and cannot be saved`;
  else if (isSaved) ariaLabel = pending ? `Removing ${eventTitle} from saved events` : `Remove ${eventTitle} from saved events`;
  else ariaLabel = pending ? `Saving ${eventTitle} to saved events` : `Save ${eventTitle} to saved events`;

  let visibleLabel = isSaved ? "Saved" : "Save event";
  if (!isLoggedIn) visibleLabel = "Save event";
  else if (isPending) visibleLabel = "Checking…";
  else if (isError) visibleLabel = "Unavailable";
  else if (cannotSave) visibleLabel = "Not saveable";
  else if (pending) visibleLabel = isSaved ? "Removing…" : "Saving…";

  const handleClick = () => {
    setActionError(null);
    saveMutation.reset();
    removeMutation.reset();
    if (!isLoggedIn) {
      router.push("/join");
      return;
    }
    if (blocked) return;
    if (isSaved) {
      removeMutation.mutate(eventId, {
        onError: (cause) => setActionError(cause.message || "Could not remove this saved event."),
      });
    } else {
      saveMutation.mutate(eventId, {
        onError: (cause) => setActionError(cause.message || "Could not save this event."),
      });
    }
  };

  const message = actionError
    ?? saveMutation.error?.message
    ?? removeMutation.error?.message
    ?? (isError ? (error?.message || "Saved state could not be loaded.") : null);

  const styles = variant === "list"
    ? "w-full justify-center border-white/10 bg-slate-950/60 py-2 text-[10px] uppercase tracking-widest text-slate-300 hover:border-brand-blue/30 hover:text-white"
    : variant === "detail"
      ? "w-full justify-center bg-gradient-to-r from-brand-indigo to-brand-blue py-3 text-xs uppercase tracking-wider text-white hover:brightness-110"
      : "w-full justify-center border-white/10 bg-slate-950/60 py-2 text-[10px] uppercase tracking-widest text-slate-300 hover:border-brand-blue/30 hover:text-white";

  return (
    <div className={variant === "card" ? "mt-4" : "space-y-2"}>
      <button
        type="button"
        onClick={handleClick}
        disabled={blocked}
        aria-pressed={isSaved}
        aria-label={ariaLabel}
        className={`inline-flex items-center gap-2 rounded-xl border px-3 font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${
          isSaved ? "border-brand-blue/30 text-brand-blue" : ""
        }`}
      >
        {pending && isLoggedIn ? (
          <RotateCw className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} aria-hidden="true" />
        )}
        <span>{visibleLabel}</span>
      </button>
      {message && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-red-300" role="alert">
          <span>{message}</span>
          {isLoggedIn && isError && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-bold uppercase tracking-wider text-brand-blue hover:text-white"
            >
              Retry saved state
            </button>
          )}
        </div>
      )}
    </div>
  );
}
