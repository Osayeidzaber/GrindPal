// Self-check for the "Too much tonight?" rule. Run: node --experimental-strip-types --no-warnings src/lib/tonight.check.ts
import assert from "node:assert/strict";
import { addDaysIso, pickToMove } from "./tonight.ts";

const tomorrow = "2026-12-11";
const items = [
  { taskId: "a", title: "Due tomorrow", minutes: 60, dueDate: "2026-12-11" },
  { examId: "e", title: "Revise", minutes: 20 },
  { taskId: "b", title: "Due Monday", minutes: 40, dueDate: "2026-12-14" },
  { taskId: "c", title: "No date", minutes: 30, dueDate: null },
];
// 150 min total, cap 90: move "No date" (last) then "Due Monday"; never the due-tomorrow task or revision.
assert.deepEqual(pickToMove(items, tomorrow).map((i) => i.title), ["No date", "Due Monday"]);
assert.deepEqual(pickToMove(items, tomorrow, 200), []);
assert.equal(addDaysIso("2026-12-31", 1), "2027-01-01");
console.log("tonight ok");
