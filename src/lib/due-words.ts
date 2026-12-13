/** Date words in a typed task ("…due tmrw", "…by Fri", "2026-12-20") → a due date, and the title without them. */
const DAYS: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const WORDS = /\s*\b(?:(?:due|by|for|on)\s+)?(?:tomorrow|tmrw|today|tonight|(?:next\s+)?(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|\d{4}-\d{2}-\d{2})\b[.!]*/gi;

const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** `today` is "YYYY-MM-DD" in the student's day. No date word → today (it was typed for tonight). */
export function dueFromText(text: string, today: string): { title: string; due: string; said: boolean } {
  const low = text.toLowerCase();
  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/)?.[1];
  const day = low.match(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/)?.[1];
  let due = today;
  let said = true;
  if (iso) due = iso;
  else if (/\btomorrow\b|\btmrw\b/.test(low)) due = addDays(today, 1);
  else if (/\btoday\b|\btonight\b/.test(low)) due = today;
  else if (day) {
    const now = new Date(`${today}T12:00:00Z`).getUTCDay();
    const ahead = (DAYS[day] - now + 7) % 7 || 7; // "Fri" on a Friday means next Friday
    due = addDays(today, ahead);
  } else said = false;
  const title = text.replace(WORDS, "").replace(/\s{2,}/g, " ").trim() || text.trim();
  return { title, due, said };
}
