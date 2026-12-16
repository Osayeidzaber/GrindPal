// Self-check for the "Too much tonight?" rule. Run: node --experimental-strip-types --no-warnings src/lib/tonight.check.ts
import assert from "node:assert/strict";
import { addDaysIso, orderTonight, pickToMove } from "./tonight.ts";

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

// Overdue first; then minutes-per-day pressure; a weak chapter's revision outranks a relaxed task.
const order = orderTonight([
  { key: "later", kind: "task" as const, subjectId: "m", minutes: 30, daysLeft: 5, priority: 2 },
  { key: "late", kind: "task" as const, subjectId: "m", minutes: 10, daysLeft: -1, priority: 3 },
  { key: "rev", kind: "revision" as const, subjectId: "p", minutes: 20, daysLeft: 2, mastery: 20 },
  { key: "big", kind: "task" as const, subjectId: "p", minutes: 60, daysLeft: 1, priority: 2 },
]).map((j) => j.key);
assert.deepEqual(order, ["late", "big", "rev", "later"]);
// Interleaving: two close maths jobs get a physics job between them.
const mixed = orderTonight([
  { key: "m1", kind: "task" as const, subjectId: "m", minutes: 40, daysLeft: 1 },
  { key: "m2", kind: "task" as const, subjectId: "m", minutes: 38, daysLeft: 1 },
  { key: "p1", kind: "task" as const, subjectId: "p", minutes: 35, daysLeft: 1 },
]).map((j) => j.key);
assert.deepEqual(mixed, ["m1", "p1", "m2"]);
console.log("tonight ok");
