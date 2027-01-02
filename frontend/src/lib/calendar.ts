export type CalendarEventInput = {
  id: string;
  title: string;
  description?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  venue?: string | null;
  location?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  source_url?: string | null;
  registration_url?: string | null;
};

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function escapeIcsText(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

export function sanitizeIcsLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function getSafeExternalUrl(
  url: string | null | undefined,
): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function formatDateOnly(year: number, month: number, day: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${year}${pad(month)}${pad(day)}`;
}

function addOneDayUtc(year: number, month: number, day: number): string {
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return formatDateOnly(
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
  );
}

function parseDateValue(
  raw: string,
  options: { exclusiveEnd?: boolean } = {},
): { isDateOnly: boolean; value: string } | null {
  const trimmed = raw.trim();
  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return {
      isDateOnly: true,
      value: options.exclusiveEnd
        ? addOneDayUtc(year, month, day)
        : formatDateOnly(year, month, day),
    };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return { isDateOnly: false, value: formatUtcTimestamp(parsed) };
}

function buildLocation(event: CalendarEventInput): string {
  const parts = [event.venue, event.city, event.state, event.country].filter(
    (part): part is string => Boolean(part && part.trim()),
  );
  if (parts.length > 0) {
    return [...new Set(parts.map((part) => part.trim()))].join(", ");
  }
  return event.location?.trim() ?? "";
}

export function buildEventIcs(event: CalendarEventInput): string {
  if (!event.start_date || !event.start_date.trim()) {
    throw new Error("Cannot build ICS event without a start_date.");
  }

  const start = parseDateValue(event.start_date);
  if (!start) {
    throw new Error("Invalid start_date for ICS export.");
  }

  let dtEndLine: string;
  if (event.end_date && event.end_date.trim()) {
    const end = parseDateValue(event.end_date, {
      exclusiveEnd: start.isDateOnly,
    });
    if (end && end.isDateOnly === start.isDateOnly) {
      const endComparable = end.value;
      if (endComparable > start.value) {
        dtEndLine = end.isDateOnly
          ? `DTEND;VALUE=DATE:${end.value}`
          : `DTEND:${end.value}`;
      } else {
        dtEndLine = start.isDateOnly
          ? `DTEND;VALUE=DATE:${parseDateValue(event.start_date, { exclusiveEnd: true })!.value}`
          : `DTEND:${start.value}`;
      }
    } else {
      dtEndLine = start.isDateOnly
        ? `DTEND;VALUE=DATE:${parseDateValue(event.start_date, { exclusiveEnd: true })!.value}`
        : `DTEND:${start.value}`;
    }
  } else {
    dtEndLine = start.isDateOnly
      ? `DTEND;VALUE=DATE:${parseDateValue(event.start_date, { exclusiveEnd: true })!.value}`
      : `DTEND:${start.value}`;
  }

  const dtStartLine = start.isDateOnly
    ? `DTSTART;VALUE=DATE:${start.value}`
    : `DTSTART:${start.value}`;

  const safeId =
    sanitizeIcsLine(event.id).replace(/[^a-zA-Z0-9._-]/g, "") || "event";
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HackTrack//Event Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${safeId}@hacktrack.app`,
    `DTSTAMP:${formatUtcTimestamp(new Date())}`,
    dtStartLine,
    dtEndLine,
    `SUMMARY:${escapeIcsText(sanitizeIcsLine(event.title || "HackTrack Event"))}`,
  ];

  const description = event.description?.trim();
  if (description) {
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
  }

  const location = buildLocation(event);
  if (location) {
    lines.push(`LOCATION:${escapeIcsText(sanitizeIcsLine(location))}`);
  }

  const safeUrl =
    getSafeExternalUrl(event.registration_url) ??
    getSafeExternalUrl(event.source_url);
  if (safeUrl) {
    lines.push(`URL:${sanitizeIcsLine(safeUrl)}`);
  }

  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function getIcsFilename(title: string, id: string): string {
  const safeTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  const safeId = id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 8);

  const base = safeTitle || "event";
  return safeId ? `${base}-${safeId}.ics` : `${base}.ics`;
}

export function downloadEventIcs(event: CalendarEventInput): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  const icsContent = buildEventIcs(event);
  const blob = new Blob([icsContent], {
    type: "text/calendar;charset=utf-8",
  });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = getIcsFilename(event.title, event.id);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(url);
}
