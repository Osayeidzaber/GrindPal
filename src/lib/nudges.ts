/** Dashboard nudges, rules only: due tomorrow, deadline crunch, neglected subject. At most one of each. */
export type Nudge = { kind: "tomorrow" | "crunch" | "balance"; text: string; href: string; action: string };

export function nudges(opts: {
  tomorrow: string;
  openTasks: { due_date: string | null }[];
  study: { subject: { name: string }; minutesWeek: number }[];
}): Nudge[] {
  const out: Nudge[] = [];
  const dueTomorrow = opts.openTasks.filter((t) => t.due_date === opts.tomorrow).length;
  if (dueTomorrow) out.push({ kind: "tomorrow", text: `${dueTomorrow} thing${dueTomorrow > 1 ? "s" : ""} due tomorrow still open.`, href: "/tonight", action: "Do it tonight" });

  // 3+ deadlines on one day, after tomorrow: suggest starting early.
  const byDay = new Map<string, number>();
  for (const t of opts.openTasks) if (t.due_date && t.due_date > opts.tomorrow) byDay.set(t.due_date, (byDay.get(t.due_date) ?? 0) + 1);
  const crunch = [...byDay].filter(([, n]) => n >= 3).sort(([a], [b]) => a.localeCompare(b))[0];
  if (crunch) out.push({ kind: "crunch", text: `${crunch[1]} things are due on ${new Date(`${crunch[0]}T12:00:00`).toLocaleDateString("en", { weekday: "long" })}. Starting one early spreads the load.`, href: "/schedule", action: "See the week" });

  // A subject with no time this week while others have plenty.
  const total = opts.study.reduce((s, x) => s + x.minutesWeek, 0);
  const idle = opts.study.find((s) => s.minutesWeek === 0);
  if (idle && total >= 60) out.push({ kind: "balance", text: `${idle.subject.name} hasn't had any study time this week. Add 20 minutes?`, href: "/focus", action: "Start 20 min" });
  return out;
}
