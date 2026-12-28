"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Check } from "lucide-react";
import {
  downloadEventIcs,
  type CalendarEventInput,
} from "@/lib/calendar";

interface AddToCalendarButtonProps {
  event: CalendarEventInput;
  className?: string;
}

export function AddToCalendarButton({
  event,
  className = "",
}: AddToCalendarButtonProps) {
  const [added, setAdded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasStartDate = Boolean(event.start_date && event.start_date.trim());

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleClick = () => {
    if (!hasStartDate) return;
    downloadEventIcs(event);
    setAdded(true);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setAdded(false);
    }, 2000);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!hasStartDate}
      aria-label={
        hasStartDate
          ? `Add ${event.title} to calendar`
          : `Cannot add ${event.title} to calendar because start date is missing`
      }
      title={
        hasStartDate
          ? "Download .ics calendar invite"
          : "Calendar export unavailable: event start date is missing"
      }
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-200 transition hover:border-brand-blue/40 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 ${className}`.trim()}
    >
      {added ? (
        <>
          <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <span>Added</span>
        </>
      ) : (
        <>
          <CalendarPlus
            className="h-4 w-4 text-brand-blue"
            aria-hidden="true"
          />
          <span>Add to Calendar</span>
        </>
      )}
    </button>
  );
}
