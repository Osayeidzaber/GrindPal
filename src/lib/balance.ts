// "Smooth my week": spreads homework so no evening goes over a cap, without AI.
// Each open task is done on its planned night (planned_for), otherwise the night before it's due.
// Work only ever moves EARLIER (never past the night before the due date), so nothing becomes late.

export type BTask = { id: string; title: string; due_date: string | null; planned_for: string | null; est_minutes: number | null };
export type Night = { date: string; minutes: number; taskIds: string[] };
export type Move = { id: string; title: string; from: string; to: string; minutes: number };

const DEFAULT_MIN = 30;
const add = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** The night a task is done on now. Overdue or due-today work counts tonight. */
export function nightOf(t: BTask, today: string): string | null {
  const n = t.planned_for ?? (t.due_date ? add(t.due_date, -1) : null);
  if (!n) return null;
  return n < today ? today : n;
}

/** Minutes per night for the 7 nights from today. */
export function weekLoad(tasks: BTask[], today: string, days = 7): Night[] {
  const nights = Array.from({ length: days }, (_, i) => ({ date: add(today, i), minutes: 0, taskIds: [] as string[] }));
  for (const t of tasks) {
    const n = nightOf(t, today);
    const night = nights.find((x) => x.date === n);
    if (!night) continue;
    night.minutes += t.est_minutes ?? DEFAULT_MIN;
    night.taskIds.push(t.id);
  }
  return nights;
}

/**
 * Moves tasks off overloaded nights onto the latest earlier night that still has room (so work stays close
 * to when it's set). Bigger tasks move first. Returns the moves and the week after them.
 */
export function smoothWeek(tasks: BTask[], today: string, cap = 90, days = 7): { moves: Move[]; before: Night[]; after: Night[] } {
  const before = weekLoad(tasks, today, days);
  const load = new Map(before.map((n) => [n.date, n.minutes]));
  const at = new Map(tasks.map((t) => [t.id, nightOf(t, today)]));
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const moves: Move[] = [];

  for (const night of [...before].reverse()) {
    if ((load.get(night.date) ?? 0) <= cap) continue;
    const here = night.taskIds
      .map((id) => byId.get(id)!)
      .sort((a, b) => (b.est_minutes ?? DEFAULT_MIN) - (a.est_minutes ?? DEFAULT_MIN));
    for (const t of here) {
      if ((load.get(night.date) ?? 0) <= cap) break;
      const m = t.est_minutes ?? DEFAULT_MIN;
      for (let d = add(night.date, -1); d >= today; d = add(d, -1)) {
        if ((load.get(d) ?? 0) + m <= cap) {
          load.set(night.date, (load.get(night.date) ?? 0) - m);
          load.set(d, (load.get(d) ?? 0) + m);
          at.set(t.id, d);
          moves.push({ id: t.id, title: t.title, from: night.date, to: d, minutes: m });
          break;
        }
      }
    }
  }
  const after = before.map((n) => ({ date: n.date, minutes: load.get(n.date) ?? 0, taskIds: tasks.filter((t) => at.get(t.id) === n.date).map((t) => t.id) }));
  return { moves, before, after };
}
