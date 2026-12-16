import "server-only";
import { check } from "@/lib/api";
import { bktMastery, type Evidence } from "@/lib/bkt";
import type { DB } from "@/lib/supabase/server";

/**
 * Chapters = rows of syllabus_topics. Progress is put together by rules (no AI):
 * - status / percent_read: set by the student (trigger keeps them in sync)
 * - minutesStudied / lastStudiedAt: summed from server-timed focus sessions + study logs (view topic_minutes)
 * - mastery (0–100 or null): P(known) × 100 from Bayesian Knowledge Tracing over every test answer on this chapter
 *   and every past-paper mark lost on it, oldest first (src/lib/bkt.ts)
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

function masteryFor(title: string, quizzes: { topics: string[]; at: string; score: number; total: number }[], mistakes: { topic: string; at: string; marks: number }[]): number | null {
  const evidence: Evidence[] = [
    ...quizzes.filter((q) => q.topics.some((t) => matches(t, title))).map((q) => ({ at: q.at, correct: q.score, wrong: q.total - q.score })),
    ...mistakes.filter((m) => matches(m.topic, title)).map((m) => ({ at: m.at, correct: 0, wrong: Math.min(5, Math.max(1, m.marks)) })),
  ];
  const p = bktMastery(evidence);
  return p === null ? null : Math.round(100 * p);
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
    db.from("past_papers").select("subject_id, mistakes, done_on").eq("user_id", userId).order("done_on", { ascending: false }).limit(50),
    db.from("exams").select("id, topic_ids").eq("user_id", userId),
  ]);
  const minBy = new Map((check(mins, "load study minutes") ?? []).map((m) => [m.topic_id as string, m]));
  const quizById = new Map((check(quizzes, "load tests") ?? []).map((x) => [x.id as string, x]));
  const scored = (check(attempts, "load test scores") ?? [])
    .filter((a) => quizById.has(a.quiz_id) && a.total > 0)
    .map((a) => ({ subject_id: quizById.get(a.quiz_id)!.subject_id as string | null, topics: (quizById.get(a.quiz_id)!.topics ?? []) as string[], at: a.created_at as string, score: a.score as number, total: a.total as number }));
  const mistakes = (check(papers, "load papers") ?? []).flatMap((p) =>
    (Array.isArray(p.mistakes) ? p.mistakes : []).map((m: { topic?: string; marks?: number }) => ({ subject_id: p.subject_id as string | null, topic: String(m.topic ?? ""), at: String(p.done_on ?? ""), marks: Number(m.marks ?? 1) || 1 })),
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
