// Self-check for the maths splitter. Run: node --experimental-strip-types --no-warnings src/lib/math-split.check.ts
import assert from "node:assert/strict";
import { splitMath } from "./math-split.ts";

const maths = (s: string) => splitMath(s).filter((p) => p.math).map((p) => (p.math ? p.tex : ""));
assert.deepEqual(maths("Half is $\\frac{1}{2}$."), ["\\frac{1}{2}"]);
assert.deepEqual(maths("Half is \\frac{1}{2} of it"), ["\\frac{1}{2}"]);
assert.deepEqual(maths("so x = \\frac{3}{4} here"), ["x = \\frac{3}{4}"]);
assert.deepEqual(maths("Area is \\pi r^2 cm"), ["\\pi r^2"]);
assert.deepEqual(maths("3 \\times 4 = 12"), ["3 \\times 4"]);
assert.deepEqual(maths("Use \\(a^2+b^2=c^2\\) now"), ["a^2+b^2=c^2"]);
assert.deepEqual(maths("$$E=mc^2$$"), ["E=mc^2"]);
assert.deepEqual(maths("It costs $5 and $10 later"), []); // money, not maths
assert.deepEqual(maths("No maths here"), []);
assert.deepEqual(maths("\\sqrt{\\frac{a}{b}}"), ["\\sqrt{\\frac{a}{b}}"]);
const parts = splitMath("Half is $\\frac{1}{2}$.");
assert.equal(parts[0].math ? "" : parts[0].text, "Half is ");
console.log("math-split ok");
