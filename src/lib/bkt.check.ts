// Self-check for Bayesian Knowledge Tracing. Run: node --experimental-strip-types --no-warnings src/lib/bkt.check.ts
import assert from "node:assert/strict";
import { BKT, bktMastery, bktStep } from "./bkt.ts";

// Hand-computed: 0.3·0.9 / (0.3·0.9 + 0.7·0.25) = 0.6067; + 0.3933·0.15 = 0.6657.
assert.ok(Math.abs(bktStep(0.3, true) - 0.6657) < 1e-3);
assert.ok(bktStep(0.3, false) < BKT.init + BKT.learn);
assert.equal(bktMastery([]), null);

const strong = bktMastery([{ at: "2026-12-01", correct: 9, wrong: 1 }])!;
const weak = bktMastery([{ at: "2026-12-01", correct: 2, wrong: 8 }])!;
assert.ok(strong > 0.9 && weak < 0.4, `${strong} ${weak}`);

// Order matters: recovering after a bad test beats slipping after a good one.
const recovered = bktMastery([{ at: "2026-12-01", correct: 1, wrong: 4 }, { at: "2026-12-05", correct: 5, wrong: 0 }])!;
const slipped = bktMastery([{ at: "2026-12-01", correct: 5, wrong: 0 }, { at: "2026-12-05", correct: 1, wrong: 4 }])!;
assert.ok(recovered > slipped);
console.log("bkt ok");
