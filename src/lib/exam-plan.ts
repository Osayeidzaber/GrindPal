/** "Where do I start?": rank an exam's topics by rules before the AI sees them (the AI only writes the schedule). */
export type TopicIn = { title: string; status: "not_started" | "in_progress" | "covered"; wrong: number };
export type Ranked = TopicIn & { score: number; reason: string };

/** Weakest first: quiz mistakes weigh most, then topics not yet studied in class. */
export function rankTopics(topics: TopicIn[]): Ranked[] {
  return topics
    .map((t) => {
      const score = t.wrong * 3 + (t.status === "not_started" ? 2 : t.status === "in_progress" ? 1 : 0);
      const reason = t.wrong ? `${t.wrong} quiz mistake${t.wrong > 1 ? "s" : ""}` : t.status === "not_started" ? "not covered yet" : t.status === "in_progress" ? "half done" : "covered: quick review";
      return { ...t, score, reason };
    })
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

/** Count wrong answers per topic across quiz attempts. */
export function wrongByTopic(attempts: { answers: (number | null)[]; questions: { answer_index: number; topic?: string }[] }[]) {
  const wrong = new Map<string, number>();
  for (const a of attempts)
    a.questions.forEach((q, i) => {
      if (q.topic && a.answers[i] !== q.answer_index) wrong.set(q.topic, (wrong.get(q.topic) ?? 0) + 1);
    });
  return wrong;
}

export type ReadinessIn = { title: string; status: "not_started" | "in_progress" | "covered"; percent_read: number; mastery: number | null };
export type Readiness = { score: number; label: "Ready" | "Getting there" | "Needs work"; read: number; tested: number; total: number; testAverage: number | null; weakest: string | null; steps: string[] };

/** How ready for an exam, 0–100: half how much of its chapters is read, half test mastery (an untested chapter counts 0). */
export function readiness(chapters: ReadinessIn[], daysLeft: number): Readiness | null {
  if (!chapters.length) return null;
  const readOf = (c: ReadinessIn) => (c.status === "covered" ? 100 : c.percent_read);
  const read = Math.round(chapters.reduce((s, c) => s + readOf(c), 0) / chapters.length);
  const tested = chapters.filter((c) => c.mastery !== null);
  const testAverage = tested.length ? Math.round(tested.reduce((s, c) => s + (c.mastery ?? 0), 0) / tested.length) : null;
  const masteryAll = chapters.reduce((s, c) => s + (c.mastery ?? 0), 0) / chapters.length;
  const score = Math.round(0.5 * read + 0.5 * masteryAll);
  const weak = [...chapters].sort((a, b) => readOf(a) + (a.mastery ?? 0) - (readOf(b) + (b.mastery ?? 0)))[0];
  const label = score >= 75 ? "Ready" : score >= 45 ? "Getting there" : "Needs work";
  return {
    score,
    label,
    read,
    tested: tested.length,
    total: chapters.length,
    testAverage,
    weakest: score >= 90 ? null : weak.title,
    steps: [
      `Read: ${read}% on average across ${chapters.length} chapter${chapters.length === 1 ? "" : "s"} (half the score).`,
      testAverage === null ? "Tested: none of these chapters yet, so that half is 0." : `Tested: ${tested.length} of ${chapters.length} chapters, averaging ${testAverage}%; untested ones count as 0 (the other half).`,
      score >= 90 ? "" : `Weakest: ${weak.title} (${readOf(weak)}% read, ${weak.mastery === null ? "not tested" : `${weak.mastery}% in tests`}).`,
      `${daysLeft} day${daysLeft === 1 ? "" : "s"} left: 75+ is Ready, 45+ is Getting there.`,
    ],
  };
}
