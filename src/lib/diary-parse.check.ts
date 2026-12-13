// Self-check for typed-diary rules. Run: node --experimental-strip-types --no-warnings src/lib/diary-parse.check.ts
import assert from "node:assert/strict";
import { parseDiary } from "./ai/precheck.ts";

const subs = ["Maths", "Physics", "English"];
const one = (line: string) => parseDiary(line, subs)!.items[0];

let r = one("maths ex 5C q1-8 due tmrw");
assert.equal(r.title, "Ex 5C q1-8");
assert.equal(r.subject, "Maths");
assert.deepEqual(r.due, { kind: "in_days", days: 1 });
r = one("Physics: worksheet Q1-10 by Fri");
assert.equal(r.title, "Worksheet Q1-10");
assert.deepEqual(r.due, { kind: "weekday", day: "Fri" });
r = one("English - read ch. 4 by Wednesday");
assert.equal(r.title, "Read ch. 4");
r = one("Maths test tomorrow");
assert.equal(r.type, "test");
assert.equal(parseDiary("random words here", subs), null); // no subject → the AI reads it
console.log("diary-parse ok");

import { dueFromText } from "./due-words.ts";
// 2026-12-13 is a Sunday.
assert.deepEqual(dueFromText("maths ex 5C q1-8 due tmrw", "2026-12-13"), { title: "maths ex 5C q1-8", due: "2026-12-14", said: true });
assert.equal(dueFromText("Read chapter 4 by Fri", "2026-12-13").due, "2026-12-18");
assert.equal(dueFromText("Essay plan", "2026-12-13").due, "2026-12-13");
assert.equal(dueFromText("Essay plan", "2026-12-13").said, false);
assert.equal(dueFromText("Quiz on Sunday", "2026-12-13").due, "2026-12-20");
console.log("due-words ok");

import { impossibleDate } from "./ai/precheck.ts";
assert.equal(impossibleDate("maths test 31st feb"), "31st feb");
assert.equal(impossibleDate("essay due April 31"), "April 31");
assert.equal(impossibleDate("test on 28 feb"), null);
assert.equal(impossibleDate("read ch 4 by wednesday"), null);
console.log("impossible-date ok");
