/** "Too much tonight?": which tasks can safely move to a later night. Rules only, no AI. */
export type PlanItem = { taskId?: string; examId?: string; title: string; minutes: number; dueDate?: string | null };

/**
 * Keeps everything due by tomorrow and all revision. Moves the rest, last-planned first,
 * until tonight is at most `capMinutes` (or nothing else can move).
 */
export function pickToMove(items: PlanItem[], tomorrow: string, capMinutes = 90): PlanItem[] {
  let total = items.reduce((s, i) => s + i.minutes, 0);
  const movable = items.filter((i) => i.taskId && (!i.dueDate || i.dueDate > tomorrow)).reverse();
  const moved: PlanItem[] = [];
  for (const i of movable) {
    if (total <= capMinutes) break;
    moved.push(i);
    total -= i.minutes;
  }
  return moved;
}

/** Something to fit into tonight. `daysLeft` until due (or the exam); `mastery` 0–100 for revision. */
export type Job = { kind: "task" | "revision"; subjectId: string | null; minutes: number; daysLeft: number | null; priority?: number; mastery?: number | null };

const PRIORITY_WEIGHT = [1.5, 1, 0.75];
const EXAM_WEIGHT = 2;
const INTERLEAVE_TOLERANCE = 0.8;

/**
 * Pressure = minutes of work still owed per remaining day (a least-laxity rate), scaled by priority,
 * or for revision by how far the weakest chapter is from mastered. Overdue work outranks everything.
 */
export function pressure(j: Job): number {
  const d = j.daysLeft ?? 7;
  if (j.kind === "task" && d < 0) return 1e6 - d;
  const rate = j.minutes / (Math.max(0, d) + 1);
  return j.kind === "task"
    ? rate * PRIORITY_WEIGHT[(j.priority ?? 2) - 1]
    : rate * EXAM_WEIGHT * (1 - (j.mastery ?? 50) / 100);
}

/**
 * Greedy by pressure, with interleaving: if the top job repeats the previous subject and another subject's job
 * is within 80% of its pressure, that one goes first (mixed practice beats blocked practice). Work due today
 * or overdue is never pushed back for this.
 */
export function orderTonight<T extends Job>(jobs: T[]): T[] {
  const left = jobs.map((j) => ({ j, p: pressure(j) })).sort((a, b) => b.p - a.p);
  const out: T[] = [];
  while (left.length) {
    let i = 0;
    const last = out.at(-1)?.subjectId;
    const top = left[0];
    if (last && top.j.subjectId === last && (top.j.daysLeft ?? 1) > 0) {
      const alt = left.findIndex((x) => x.j.subjectId !== last && x.p >= top.p * INTERLEAVE_TOLERANCE);
      if (alt > 0) i = alt;
    }
    out.push(left.splice(i, 1)[0].j);
  }
  return out;
}

export const addDaysIso =(iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
