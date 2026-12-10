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
