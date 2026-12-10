// Date/timetable maths. Kept out of the AI on purpose: the model only says WHAT the
// homework is and roughly WHEN ("next class", "Friday"); exact dates are computed here.

export type Slot = { subject_id: string; day_of_week: number; start_time: string };

/** "YYYY-MM-DD" for `date` in the given IANA time zone. */
export function isoDateInTz(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Parse "YYYY-MM-DD" as a UTC-midnight date so day arithmetic ignores DST. */
export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(iso: string, days: number): string {
  const d = parseIso(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const dayOfWeek = (iso: string) => parseIso(iso).getUTCDay(); // 0 = Sunday

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIso(toIso).getTime() - parseIso(fromIso).getTime()) / 86_400_000);
}

/** Next date strictly after `fromIso` on which `subjectId` has a class (within 14 days). */
export function nextClass(subjectId: string, slots: Slot[], fromIso: string): { date: string; start: string } | null {
  const mine = slots.filter((s) => s.subject_id === subjectId);
  if (!mine.length) return null;
  for (let i = 1; i <= 14; i++) {
    const date = addDays(fromIso, i);
    const dow = dayOfWeek(date);
    const slot = mine
      .filter((s) => s.day_of_week === dow)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))[0];
    if (slot) return { date, start: slot.start_time.slice(0, 5) };
  }
  return null;
}

/** Next date strictly after `fromIso` that falls on weekday `dow` (0 = Sunday). */
export function nextWeekday(dow: number, fromIso: string): string {
  for (let i = 1; i <= 7; i++) {
    const date = addDays(fromIso, i);
    if (dayOfWeek(date) === dow) return date;
  }
  return addDays(fromIso, 7);
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const dayName = (iso: string) => DAY_NAMES[dayOfWeek(iso)];

export function dayIndex(value: string | number): number | null {
  if (typeof value === "number") return value >= 0 && value <= 6 ? value : null;
  const v = value.trim().toLowerCase().slice(0, 3);
  const i = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(v);
  return i >= 0 ? i : null;
}

/** "HH:MM" + minutes → "HH:MM" (clamped to the same day). */
export function addMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
