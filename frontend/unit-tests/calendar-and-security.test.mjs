import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  buildEventIcs,
  downloadEventIcs,
  escapeIcsText,
  getIcsFilename,
  getSafeExternalUrl,
  sanitizeIcsLine,
} from "../src/lib/calendar.ts";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readRel(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

describe("calendar ICS utilities", () => {
  it("escapes ICS reserved characters and strips CR", () => {
    assert.equal(
      escapeIcsText("Line 1\r\nLine 2; a, b\\c\rLine 3"),
      "Line 1\\nLine 2\\; a\\, b\\\\cLine 3",
    );
  });

  it("strips CR and LF to neutralize CRLF injection", () => {
    assert.equal(
      sanitizeIcsLine("Valid Title\r\nEND:VEVENT\nBEGIN:VEVENT"),
      "Valid Title END:VEVENT BEGIN:VEVENT",
    );
  });

  it("allows only http and https external URLs", () => {
    assert.equal(
      getSafeExternalUrl("https://example.com/event?id=1"),
      "https://example.com/event?id=1",
    );
    assert.equal(
      getSafeExternalUrl("http://example.com/register"),
      "http://example.com/register",
    );
    assert.equal(getSafeExternalUrl("javascript:alert(1)"), null);
    assert.equal(getSafeExternalUrl("data:text/html,<script>alert(1)</script>"), null);
    assert.equal(getSafeExternalUrl("vbscript:msgbox(1)"), null);
    assert.equal(getSafeExternalUrl("not-a-url"), null);
    assert.equal(getSafeExternalUrl(""), null);
    assert.equal(getSafeExternalUrl(null), null);
    assert.equal(getSafeExternalUrl(undefined), null);
  });

  it("generates safe ASCII .ics filenames", () => {
    const filename = getIcsFilename(
      "../../Pune AI Hack! 2026 — Edition 🚀",
      "123e4567-e89b-12d3-a456-426614174000",
    );
    assert.match(filename, /^[a-z0-9-]+\.ics$/);
    assert.equal(filename, "pune-ai-hack-2026-edition-123e4567.ics");
    assert.equal(getIcsFilename("!!!", "abc-123"), "event-abc123.ics");
  });

  it("builds valid RFC 5545 .ics text with CRLF line endings", () => {
    const ics = buildEventIcs({
      id: "123e4567-e89b-12d3-a456-426614174000",
      title: "HackTrack Buildathon; Pune, IN",
      description: "Build fast.\nShip real apps.",
      start_date: "2026-05-10",
      end_date: "2026-05-12",
      venue: "COEP Auditorium",
      city: "Pune",
      state: "Maharashtra",
      country: "India",
      registration_url: "https://example.com/register",
    });

    assert.ok(ics.endsWith("\r\n"));
    const lines = ics.split("\r\n").filter(Boolean);
    assert.equal(lines[0], "BEGIN:VCALENDAR");
    assert.equal(lines.at(-1), "END:VCALENDAR");
    assert.ok(lines.includes("VERSION:2.0"));
    assert.ok(lines.includes("DTSTART;VALUE=DATE:20260510"));
    assert.ok(lines.includes("DTEND;VALUE=DATE:20260513"));
    assert.ok(lines.includes("SUMMARY:HackTrack Buildathon\\; Pune\\, IN"));
    assert.ok(lines.includes("DESCRIPTION:Build fast.\\nShip real apps."));
    assert.ok(lines.includes("LOCATION:COEP Auditorium\\, Pune\\, Maharashtra\\, India"));
    assert.ok(lines.includes("URL:https://example.com/register"));
    assert.equal(lines.filter((line) => line === "END:VEVENT").length, 1);
  });

  it("neutralizes CRLF injection and blocks unsafe URLs in generated ICS", () => {
    const ics = buildEventIcs({
      id: "evt-1\r\nSUMMARY:Injected",
      title: "Safe\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:Evil",
      start_date: "2026-06-01",
      location: "Hall A\r\nURL:https://evil.example",
      registration_url: "javascript:alert(1)",
      source_url: "data:text/html,evil",
    });

    const lines = ics.split("\r\n").filter(Boolean);
    assert.equal(lines.filter((line) => line === "BEGIN:VEVENT").length, 1);
    assert.equal(lines.filter((line) => line === "END:VEVENT").length, 1);
    assert.equal(lines.filter((line) => line.startsWith("SUMMARY:")).length, 1);
    assert.equal(lines.filter((line) => line.startsWith("URL:")).length, 0);
  });

  it("throws when start_date is missing and downloadEventIcs is safe without DOM", () => {
    assert.throws(
      () => buildEventIcs({ id: "no-date", title: "No Date Event" }),
      /start_date/,
    );
    assert.doesNotThrow(() =>
      downloadEventIcs({ id: "no-date", title: "No Date Event" }),
    );
  });
});

describe("AddToCalendarButton component safety", () => {
  it("declares client directive, accessible button semantics, and no raw HTML injection", () => {
    const src = readRel("src/components/events/AddToCalendarButton.tsx");

    assert.match(src, /^"use client";/m);
    assert.match(src, /type="button"/);
    assert.match(src, /aria-label=/);
    assert.match(src, /CalendarPlus/);
    assert.match(src, /downloadEventIcs/);
    assert.doesNotMatch(src, /dangerouslySetInnerHTML/);
  });
});
