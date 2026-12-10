// Self-check for Teach Pal's rule marking. Run: node --experimental-strip-types --no-warnings src/lib/teach-check.check.ts
import assert from "node:assert/strict";
import { markExplanation } from "./teach-check.ts";

const src = {
  cards: [{ front: "What gas do plants take in for photosynthesis?", back: "Carbon dioxide from the air" }],
  notes: [{
    title: "Photosynthesis",
    content: "",
    summary: { key_points: ["Photosynthesis happens in the chloroplasts using chlorophyll", "Light energy is converted into chemical energy stored in glucose", "Oxygen is released as a waste product"] },
  }],
};
const good = markExplanation("Photosynthesis", "Photosynthesis is how plants make food. It happens in chloroplasts because chlorophyll absorbs light energy and turns it into chemical energy stored as glucose. Plants take in carbon dioxide from the air and water, and release oxygen as a waste product. For example a leaf in sunlight is doing this all day, so plants need light to grow well.", src);
const weak = markExplanation("Photosynthesis", "Photosynthesis is when plants are green and they grow in the sun a lot.", src);
assert.ok(good.score >= 80, `good ${good.score}`);
assert.ok(weak.score < 50, `weak ${weak.score}`);
assert.ok(weak.missing.length >= 3);
assert.ok(weak.cards.length >= 1 && weak.cards.every((c) => c.front.includes("_____") || c.back.length > 0));
const none = markExplanation("Volcanoes", "A volcano is a mountain. For example Mount Etna erupts because magma rises.", { cards: [], notes: [] });
assert.equal(none.sources, 0);
assert.ok(none.score <= 60);
console.log("teach-check ok", good.score, weak.score, none.score);
