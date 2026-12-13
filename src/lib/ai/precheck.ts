import type { DiaryExtraction } from "./schemas";

/**
 * Logic before AI. Each helper answers "can we do this ourselves?" so the AI is only called when it adds something.
 * Everything here is plain rules: no network, no quota.
 */

/** Same text with different spacing or case → same cache key, so near-duplicates never cost a second AI call. */
export const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** True when there's nothing for the AI to read (blank, a few characters, or only punctuation). */
export const tooThin = (s: string) => normalise(s).replace(/[^\p{L}\p{N}]/gu, "").length < 4;

/** "Term: meaning", "Term - meaning", "Term = meaning" lines → flashcards with no AI. */
export function cardsFromPairs(text: string, max: number) {
  const out: { front: string; back: string }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.replace(/^\s*[-*•\d.)]+\s*/, "").match(/^(.{2,120}?)\s*(?::|=|\s[-–—]\s)\s*(.{2,500})$/);
    if (m && !/^https?$/i.test(m[1])) out.push({ front: m[1].trim(), back: m[2].trim() });
    if (out.length >= max) break;
  }
  return out;
}

const DAYS: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

/**
 * Typed diary lines like "Physics: worksheet Q1-10 by Fri" or "Maths test tomorrow".
 * Returns the extraction when EVERY line is understood (subject found); otherwise null, and the AI reads it instead.
 */
export function parseDiary(text: string, subjects: string[]): DiaryExtraction | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length || lines.length > 25) return null;
  const items: DiaryExtraction["items"] = [];
  for (const line of lines) {
    const low = line.toLowerCase();
    // Subject: full name, or a 3+ letter prefix at the start of the line ("phy", "maths").
    const subject =
      subjects.find((s) => low.startsWith(s.toLowerCase())) ??
      subjects.find((s) => {
        const first = low.match(/^([a-z]{3,})/)?.[1];
        return first ? s.toLowerCase().startsWith(first) : false;
      });
    if (!subject) return null;
    // Drop the subject label: "Maths: ex 5C" / "Maths - ex 5C", or just a leading subject word ("maths ex 5C").
    // Only a colon or a SPACED dash separates; a hyphen inside "q1-8" never does.
    const label = line.match(/^[^:]{1,40}:\s*/) ?? line.match(/^\S{1,40}\s+[-–—]\s+/);
    const firstWord = line.match(/^([A-Za-z]{3,})\s+/);
    const stripped = label ? line.slice(label[0].length) : firstWord && subject.toLowerCase().startsWith(firstWord[1].toLowerCase()) ? line.slice(firstWord[0].length) : line;
    const title = stripped.trim() || line;
    const type = /\b(test|exam|quiz|mock)\b/.test(low) ? "test" : /\bproject\b/.test(low) ? "project" : /\b(revise|revision)\b/.test(low) ? "revision" : "homework";
    const day = low.match(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/)?.[1];
    const iso = line.match(/\b(\d{4}-\d{2}-\d{2})\b/)?.[1];
    const due: DiaryExtraction["items"][number]["due"] = iso
      ? { kind: "date", date: iso }
      : /\btomorrow\b|\btmrw\b/.test(low)
        ? { kind: "in_days", days: 1 }
        : /\btoday\b|\btonight\b/.test(low)
          ? { kind: "in_days", days: 0 }
          : day
            ? { kind: "weekday", day: DAYS[day] }
            : { kind: "next_class" };
    const done = /(✓|✔|\bdone\b|\bfinished\b)/.test(low);
    // The due date is its own field, so drop the date words from the title ("worksheet by Fri" → "worksheet").
    const clean = title
      .replace(/\s*(✓|✔)\s*$/, "")
      .replace(/\s*\b(?:(?:due|by|for|on)\s+)?(?:tomorrow|tmrw|today|tonight|(?:next\s+)?(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|\d{4}-\d{2}-\d{2})\b[.!]*/gi, "")
      .trim() || title;
    const nice = clean.charAt(0).toUpperCase() + clean.slice(1);
    items.push({ title: nice.slice(0, 200), subject, type, due, est_minutes: type === "test" ? 45 : 30, already_done: done, topics: [] });
  }
  return { items, not_understood: [] };
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MAX_DAY = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** A written date that doesn't exist ("31st feb", "april 31"), so it's flagged instead of silently moved. */
export function impossibleDate(text: string): string | null {
  const mo = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
  const re = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${mo}\\b|\\b${mo}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "gi");
  for (const m of text.matchAll(re)) {
    const mon = MONTHS.indexOf((m[2] ?? m[3]).toLowerCase());
    const day = Number(m[1] ?? m[4]);
    if (mon >= 0 && (day < 1 || day > MAX_DAY[mon])) return m[0];
  }
  return null;
}
