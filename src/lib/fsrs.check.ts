// Self-check for FSRS scheduling. Run: node --experimental-strip-types --no-warnings src/lib/fsrs.check.ts
import assert from "node:assert/strict";
import { intervalDays, retrievability, review } from "./fsrs.ts";

assert.ok(Math.abs(retrievability(10, 10) - 0.9) < 1e-9);
assert.equal(intervalDays(10), 10);

const first = review(null, 0, 3);
assert.equal(intervalDays(first.stability), 4);

// Knowing it on time grows the gap; forgetting shrinks stability and raises difficulty.
const good = review(first, 4, 3);
const lapse = review(good, intervalDays(good.stability), 1);
assert.ok(good.stability > first.stability * 2, `${good.stability}`);
assert.ok(lapse.stability < good.stability && lapse.difficulty > good.difficulty);

// Reviewing late (lower recall) and still knowing it is stronger evidence than reviewing early.
assert.ok(review(good, 60, 3).stability > review(good, 2, 3).stability);
console.log("fsrs ok");
