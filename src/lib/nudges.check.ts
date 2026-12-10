// Self-check for dashboard nudges. Run: node --experimental-strip-types --no-warnings src/lib/nudges.check.ts
import assert from "node:assert/strict";
import { nudges } from "./nudges.ts";

const n = nudges({
  tomorrow: "2026-12-11",
  openTasks: [{ due_date: "2026-12-11" }, { due_date: "2026-12-14" }, { due_date: "2026-12-14" }, { due_date: "2026-12-14" }, { due_date: null }],
  study: [{ subject: { name: "Physics" }, minutesWeek: 120 }, { subject: { name: "Geography" }, minutesWeek: 0 }],
});
assert.deepEqual(n.map((x) => x.kind), ["tomorrow", "crunch", "balance"]);
assert.match(n[0].text, /^1 thing due tomorrow/);
assert.match(n[2].text, /^Geography/);
// Quiet week (under an hour total): no balance nag.
assert.equal(nudges({ tomorrow: "2026-12-11", openTasks: [], study: [{ subject: { name: "A" }, minutesWeek: 0 }] }).length, 0);
console.log("nudges ok");
