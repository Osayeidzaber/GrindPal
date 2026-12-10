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

export const addDaysIso = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
