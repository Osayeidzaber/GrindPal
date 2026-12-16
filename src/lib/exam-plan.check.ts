// Self-check for exam-plan rules. Run: node --experimental-strip-types src/lib/exam-plan.check.ts
import assert from "node:assert/strict";
import { rankTopics, readiness, wrongByTopic } from "./exam-plan.ts";

const wrong = wrongByTopic([
  { answers: [0, 1, null], questions: [{ answer_index: 0, topic: "Ohm" }, { answer_index: 2, topic: "Waves" }, { answer_index: 1, topic: "Waves" }] },
]);
assert.equal(wrong.get("Waves"), 2);
assert.equal(wrong.get("Ohm"), undefined);

const ranked = rankTopics([
  { title: "Covered", status: "covered", wrong: 0 },
  { title: "Fresh", status: "not_started", wrong: 0 },
  { title: "Waves", status: "covered", wrong: 2 },
]);
assert.deepEqual(ranked.map((r) => r.title), ["Waves", "Fresh", "Covered"]);
assert.equal(ranked[0].reason, "2 quiz mistakes");
console.log("exam-plan ok");

const r = readiness([
  { title: "Forces", status: "covered", percent_read: 100, mastery: 80 },
  { title: "Waves", status: "in_progress", percent_read: 40, mastery: null },
], 5)!;
assert.equal(r.score, 55);
assert.equal(r.weakest, "Waves");
assert.equal(r.label, "Getting there");
assert.equal(readiness([], 3), null);
console.log("readiness ok");
