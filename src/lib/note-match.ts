// Finds the tasks and syllabus topics a focus note talks about, with plain word matching (no AI call).
const STOP = new Set("the and for with from that this did done finished finish read some all part page pages worked work on of to in a an my".split(" "));
const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/'s\b/g, "")
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );

export type Matchable = { id: string; title: string; subject_id: string | null };

/** Items whose title words mostly appear in the note; the session's subject breaks ties. Best 3. */
export function matchNote<T extends Matchable>(note: string, items: T[], subjectId: string | null): T[] {
  const n = words(note);
  if (!n.size) return [];
  return items
    .map((it) => {
      const t = [...words(it.title)];
      const hit = t.filter((w) => n.has(w)).length;
      return { it, score: t.length ? hit / t.length + (it.subject_id && it.subject_id === subjectId ? 0.2 : 0) : 0, hit };
    })
    .filter((x) => x.hit > 0 && x.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.it);
}
