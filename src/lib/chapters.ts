import "server-only";
import { check } from "@/lib/api";
import type { DB } from "@/lib/supabase/server";

/**
 * Chapters = rows of syllabus_topics. Progress is put together by rules (no AI):
 * - status / percent_read: set by the student (trigger keeps them in sync)
 * - minutesStudied / lastStudiedAt: summed from server-timed focus sessions + study logs (view topic_minutes)
 * - mastery (0–100 or null): practice-test scores on quizzes that named this chapter, minus past-paper marks lost on it
 */
export type Chapter = {
  id: string;
  subject_id: string;
  parent_id: string | null;
  title: string;
  position: number;
  status: "not_started" | "in_progress" | "covered";
  percent_read: number;
  minutesStudied: number;
  lastStudiedAt: string | null;
  mastery: number | null;
  examIds: string[];
};

export type SubjectRollup = { subjectId: string; chapters: number; done: number; reading: number; percentRead: number; minutesStudied: number; mastery: number | null };

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const matches = (a: string, b: string) => {
  const x = norm(a), y = norm(b);
  return !!x && !!y && (x === y || (x.length >= 4 && y.includes(x)) || (y.length >= 4 && x.includes(y)));
};

/** Pure: mastery from test scores and paper mistakes. Exported for the rule self-check. */
export function masteryFor(title: string, quizzes: { topics: string[]; pct: number }[], mistakes: { topic: string; marks: number }[]): number | null {
  const scores = quizzes.filter((q) => q.topics.some((t) => matches(t, title))).map((q) => q.pct).slice(0, 3);
  const lost = mistakes.filter((m) => matches(m.topic, title)).reduce((s, m) => s + Math.max(1, m.marks), 0);
  if (!scores.length && !lost) return null;
  const base = scores.length ? scores.reduce((s, x) => s + x, 0) / scores.length : 70;
  return Math.max(0, Math.min(100, Math.round(base - Math.min(40, lost * 4))));
}

export async function loadChapters(db: DB, userId: string, subjectId?: string) {
  let q = db.from("syllabus_topics").select("id, subject_id, parent_id, title, position, status, percent_read").eq("user_id", userId);
  if (subjectId) q = q.eq("subject_id", subjectId);
  const rows = (check(await q.order("position"), "load chapters") ?? []) as Omit<Chapter, "minutesStudied" | "lastStudiedAt" | "mastery" | "examIds">[];
  const ids = rows.map((r) => r.id);
  if (!ids.length) return { chapters: [] as Chapter[], subjects: [] as SubjectRollup[] };

  const [mins, quizzes, attempts, papers, exams] = await Promise.all([
    db.from("topic_minutes").select("topic_id, minutes_studied, last_studied_at").in("topic_id", ids),
    db.from("quizzes").select("id, subject_id, topics").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    db.from("quiz_attempts").select("quiz_id, score, total, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
    db.from("past_papers").select("subject_id, mistakes").eq("user_id", userId).order("done_on", { ascending: false }).limit(50),
    db.from("exams").select("id, topic_ids").eq("user_id", userId),
  ]);
  const minBy = new Map((check(mins, "load study minutes") ?? []).map((m) => [m.topic_id as string, m]));
  const quizById = new Map((check(quizzes, "load tests") ?? []).map((x) => [x.id as string, x]));
  const scored = (check(attempts, "load test scores") ?? [])
    .filter((a) => quizById.has(a.quiz_id) && a.total > 0)
    .map((a) => ({ subject_id: quizById.get(a.quiz_id)!.subject_id as string | null, topics: (quizById.get(a.quiz_id)!.topics ?? []) as string[], pct: (100 * a.score) / a.total }));
  const mistakes = (check(papers, "load papers") ?? []).flatMap((p) =>
    (Array.isArray(p.mistakes) ? p.mistakes : []).map((m: { topic?: string; marks?: number }) => ({ subject_id: p.subject_id as string | null, topic: String(m.topic ?? ""), marks: Number(m.marks ?? 1) || 1 })),
  );
  const examRows = check(exams, "load exams") ?? [];

  const chapters: Chapter[] = rows.map((r) => {
    const m = minBy.get(r.id);
    return {
      ...r,
      minutesStudied: m?.minutes_studied ?? 0,
      lastStudiedAt: m?.last_studied_at ?? null,
      mastery: masteryFor(r.title, scored.filter((s) => !s.subject_id || s.subject_id === r.subject_id), mistakes.filter((x) => !x.subject_id || x.subject_id === r.subject_id)),
      examIds: examRows.filter((e) => (e.topic_ids ?? []).includes(r.id)).map((e) => e.id as string),
    };
  });

  const bySubject = new Map<string, Chapter[]>();
  for (const c of chapters.filter((c) => !c.parent_id)) bySubject.set(c.subject_id, [...(bySubject.get(c.subject_id) ?? []), c]);
  const subjects: SubjectRollup[] = [...bySubject].map(([sid, list]) => {
    const all = chapters.filter((c) => c.subject_id === sid);
    const mastered = list.filter((c) => c.mastery !== null);
    return {
      subjectId: sid,
      chapters: list.length,
      done: list.filter((c) => c.status === "covered").length,
      reading: list.filter((c) => c.status === "in_progress").length,
      percentRead: Math.round(list.reduce((s, c) => s + c.percent_read, 0) / list.length),
      minutesStudied: all.reduce((s, c) => s + c.minutesStudied, 0),
      mastery: mastered.length ? Math.round(mastered.reduce((s, c) => s + (c.mastery ?? 0), 0) / mastered.length) : null,
    };
  });
  return { chapters, subjects };
}

/** Pure: which chapters of an exam need work, weakest first (used by exam plan + tonight). */
export function chaptersToRevise(chapters: Chapter[]) {
  const score = (c: Chapter) => (c.status === "covered" ? 0 : 40) + (100 - c.percent_read) * 0.3 + (c.mastery === null ? 20 : 100 - c.mastery) * 0.5;
  return [...chapters].sort((a, b) => score(b) - score(a)).map((c) => ({
    ...c,
    reason: c.status !== "covered" ? `Only ${c.percent_read}% read` : c.mastery !== null && c.mastery < 60 ? `Test mastery ${c.mastery}%` : c.mastery === null ? "Not tested yet" : "Keep it fresh",
  }));
}
