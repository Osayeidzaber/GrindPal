// Self-check for the week balancer. Run: node --experimental-strip-types --no-warnings src/lib/balance.check.ts
import assert from "node:assert/strict";
import { smoothWeek, weekLoad } from "./balance.ts";

const today = "2026-12-14"; // Monday
const t = (id: string, due: string, m: number, planned: string | null = null) => ({ id, title: id, due_date: due, planned_for: planned, est_minutes: m });
// Thursday night is crunch: three things due Friday.
const tasks = [t("a", "2026-12-18", 60), t("b", "2026-12-18", 45), t("c", "2026-12-18", 40), t("d", "2026-12-15", 30)];
const w = weekLoad(tasks, today);
assert.equal(w[3].minutes, 145); // Thu
assert.equal(w[0].minutes, 30); // Mon (d due Tue)
const r = smoothWeek(tasks, today, 90);
assert.ok(r.after.every((n) => n.minutes <= 90), JSON.stringify(r.after));
assert.ok(r.moves.every((m) => m.to < m.from && m.to >= today));
// Nothing moves past the night before its due date.
for (const m of r.moves) assert.ok(m.to <= "2026-12-17");
// Overdue work counts tonight and never moves.
const o = smoothWeek([t("late", "2026-12-10", 200)], today, 90);
assert.equal(o.moves.length, 0);
assert.equal(o.before[0].minutes, 200);
console.log("balance ok", r.moves.map((m) => `${m.id}:${m.from}->${m.to}`).join(" "));
