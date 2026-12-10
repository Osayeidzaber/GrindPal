// Self-check. Run: node --experimental-strip-types --no-warnings src/lib/note-match.check.ts
import assert from "node:assert/strict";
import { matchNote } from "./note-match.ts";

const items = [
  { id: "t1", title: "Physics worksheet Q1-10", subject_id: "phy" },
  { id: "t2", title: "Read English chapter 4", subject_id: "eng" },
  { id: "p1", title: "Newton's laws of motion", subject_id: "phy" },
  { id: "p2", title: "Organic chemistry", subject_id: "chem" },
];
assert.deepEqual(matchNote("Finished Q1-6 of the physics worksheet, then newton laws motion", items, "phy").map((x) => x.id).sort(), ["p1", "t1"]);
assert.deepEqual(matchNote("read chapter 4", items, null).map((x) => x.id), ["t2"]);
assert.deepEqual(matchNote("just vibes", items, null), []);
assert.deepEqual(matchNote("", items, null), []);
console.log("note-match ok");
