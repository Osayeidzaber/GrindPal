// Teach Pal without AI: marks a student's explanation against THEIR OWN material for that topic
// (flashcards, note key points/terms, note sentences). Plain word matching with light stemming.
// Every point comes from something the student wrote or kept, so nothing is made up.

const STOP = new Set(
  ("the and for with from that this these those there their they them then than what when where which while who whom why how " +
    "are was were been being have has had does did doing into onto over under also only just very more most much many such " +
    "can could would should will shall may might must its it's your you our ours his her hers him she he not but because so " +
    "each every some any all both either neither one two three about above below after before between during through until upon").split(" "),
);
const stem = (w: string) => w.replace(/(ies)$/, "y").replace(/(ing|edly|ed|es|s|ly)$/, "").slice(0, 9);
export const terms = (s: string) =>
  new Set(
    s.toLowerCase()
      .replace(/'s\b/g, "")
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 3 && !STOP.has(w))
      .map(stem),
  );

export type Idea = { text: string; source: "card" | "note"; front?: string };
export type Source = {
  cards: { front: string; back: string }[];
  notes: { title: string; content: string; summary: { key_points?: string[]; key_terms?: { term: string; meaning: string }[] } | null }[];
};

/** Ideas the student's own material says matter for this topic (max 12). */
export function ideasFor(topic: string, src: Source): Idea[] {
  const t = terms(topic);
  const about = (s: string) => [...t].some((w) => terms(s).has(w));
  const ideas: Idea[] = [];
  const seen = new Set<string>();
  const add = (i: Idea) => {
    const k = [...terms(i.text)].sort().join(" ");
    if (!k || seen.has(k)) return;
    seen.add(k);
    ideas.push(i);
  };
  for (const c of src.cards) if (about(c.front + " " + c.back)) add({ text: c.back, front: c.front, source: "card" });
  for (const n of src.notes) {
    const onTopic = about(n.title);
    for (const kt of n.summary?.key_terms ?? []) if (onTopic || about(kt.term + " " + kt.meaning)) add({ text: `${kt.term}: ${kt.meaning}`, source: "note" });
    for (const p of n.summary?.key_points ?? []) if (onTopic || about(p)) add({ text: p, source: "note" });
    if (!n.summary?.key_points?.length) {
      n.content.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter((x) => x.length > 25 && x.length < 260)
        .filter((x) => onTopic || about(x)).slice(0, 6).forEach((x) => add({ text: x, source: "note" }));
    }
  }
  return ideas.slice(0, 12);
}

/** Share of an idea's key words (topic words excluded) that the explanation uses. */
function coverage(idea: Idea, said: Set<string>, topic: Set<string>) {
  const k = [...terms(idea.text)].filter((w) => !topic.has(w));
  if (!k.length) return 1;
  return k.filter((w) => said.has(w)).length / k.length;
}

export type RuleFeedback = {
  score: number;
  verdict: string;
  gotRight: string[];
  missing: string[];
  wrong: { said: string; fix: string }[];
  cards: { front: string; back: string }[];
  followUp: string;
  checklist: { label: string; ok: boolean }[];
  sources: number;
};

/** Marks the explanation. With no material for the topic, it still checks the shape of a good explanation. */
export function markExplanation(topic: string, explanation: string, src: Source): RuleFeedback {
  const said = terms(explanation);
  const topicTerms = terms(topic);
  const lower = explanation.toLowerCase();
  const words = explanation.trim().split(/\s+/).filter(Boolean).length;
  const checklist = [
    { label: "Says what it is", ok: /\b(is|are|means|refers to|is called|is when)\b/.test(lower) },
    { label: "Explains why or how", ok: /\b(because|so that|therefore|this means|which causes|causes|leads to|due to|in order to)\b/.test(lower) },
    { label: "Gives an example", ok: /\b(for example|for instance|e\.g\.|such as|like when|imagine)\b/.test(lower) },
    { label: "Enough detail (60+ words)", ok: words >= 60 },
  ];
  const shape = checklist.filter((c) => c.ok).length / checklist.length;

  const ideas = ideasFor(topic, src);
  const scored = ideas.map((i) => ({ i, c: coverage(i, said, topicTerms) }));
  const hit = scored.filter((x) => x.c >= 0.5);
  const miss = scored.filter((x) => x.c < 0.5).sort((a, b) => a.c - b.c);

  const score = ideas.length
    ? Math.round(100 * (0.8 * (scored.reduce((s, x) => s + Math.min(1, x.c * 1.4), 0) / ideas.length) + 0.2 * shape))
    : Math.round(100 * shape * 0.6);

  // Cloze cards for missed note ideas (flashcards already in the deck aren't duplicated).
  const cards = miss
    .filter((x) => x.i.source === "note")
    .slice(0, 5)
    .map(({ i }) => {
      const key = [...i.text.matchAll(/[\p{L}\p{N}-]{5,}/gu)].map((m) => m[0]).filter((w) => !topicTerms.has(stem(w.toLowerCase()))).sort((a, b) => b.length - a.length)[0];
      return key
        ? { front: `Fill the gap (${topic}): ${i.text.replace(key, "_____")}`, back: key }
        : { front: `What should you remember about ${topic}?`, back: i.text };
    });

  const firstMiss = miss[0]?.i;
  const followUp = firstMiss
    ? firstMiss.front ? `Try answering this without notes: ${firstMiss.front}` : `Add this to your explanation in your own words: ${firstMiss.text}`
    : !checklist[2].ok ? `Add a real-life example of ${topic}.` : `Explain ${topic} to someone younger in three sentences.`;

  const verdict = !ideas.length
    ? `No notes or flashcards on “${topic}” yet, so Pal could only check how you explained it. Add notes to get a full mark.`
    : score >= 80 ? `You covered ${hit.length} of ${ideas.length} key ideas from your own notes. Strong.`
    : score >= 55 ? `You covered ${hit.length} of ${ideas.length} key ideas. A couple more and you've got it.`
    : `You covered ${hit.length} of ${ideas.length} key ideas from your notes. The gaps below are what to learn next.`;

  return {
    score: Math.max(0, Math.min(100, score)),
    verdict,
    gotRight: hit.slice(0, 5).map(({ i }) => i.front ?? i.text),
    missing: miss.slice(0, 5).map(({ i }) => i.front ? `${i.front} → ${i.text}` : i.text),
    wrong: [],
    cards,
    followUp,
    checklist,
    sources: ideas.length,
  };
}
