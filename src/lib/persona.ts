import "server-only";
import type { DB } from "@/lib/supabase/server";
import type { Profile } from "@/lib/api";
import { addDays, daysBetween, isoDateInTz } from "@/lib/schedule";
import type { ChatMessage } from "@/lib/ai/openrouter";

/**
 * One picture of the student, built from what they've told us and what they've done.
 * Rules read it and change the site (exam mode, hard quizzes, wording); the same facts become a short brief
 * that goes into every AI prompt, so answers fit this student instead of a generic one.
 * Everything here is plain logic: each rule says when it switches on, so the student can see why.
 */
export type RuleKey = "exam_mode" | "young" | "senior" | "behind" | "strong" | "struggling";
export type Rule = { key: RuleKey; title: string; why: string; does: string[] };
export type Persona = {
  facts: { grade: number | null; level: string | null; curriculum: string | null; subjects: string[]; nextExam: { title: string; subject: string | null; days: number } | null; overdue: number; quizAverage: number | null; quizCount: number; weakTopics: string[] };
  rules: Rule[];
  on: Partial<Record<RuleKey, true>>;
  brief: string;
};

const SENIOR = new Set(["igcse", "o_level", "as_level", "a_level", "ssc", "hsc", "ib"]);
const LEVEL_NAME: Record<string, string> = { igcse: "IGCSE", o_level: "O Level", as_level: "AS Level", a_level: "A Level", ssc: "SSC", hsc: "HSC", ib: "IB" };

export async function loadPersona(db: DB, profile: Profile): Promise<Persona> {
  const uid = profile.id;
  const today = isoDateInTz(new Date(), profile.timezone);
  const [extra, subjects, exams, overdue, quizzes, topics] = await Promise.all([
    db.from("profiles").select("level, curriculum").eq("id", uid).maybeSingle(),
    db.from("subjects").select("id, name").eq("user_id", uid).order("position"),
    db.from("exams").select("title, exam_date, subjects(name)").eq("user_id", uid).gte("exam_date", today).lte("exam_date", addDays(today, 30)).order("exam_date").limit(1),
    db.from("tasks").select("id", { count: "exact", head: true }).eq("user_id", uid).neq("status", "done").lt("due_date", today),
    db.from("quiz_attempts").select("score, total").eq("user_id", uid).order("created_at", { ascending: false }).limit(5),
    db.from("syllabus_topics").select("title, status").eq("user_id", uid).neq("status", "covered").order("position").limit(3),
  ]);
  const ex = (extra.data ?? {}) as { level?: string | null; curriculum?: string | null };
  const e = (exams.data?.[0] ?? null) as unknown as { title: string; exam_date: string; subjects: { name: string } | null } | null;
  const qs = (quizzes.data ?? []) as { score: number; total: number }[];
  const quizAverage = qs.length ? Math.round((100 * qs.reduce((s, q) => s + q.score / Math.max(1, q.total), 0)) / qs.length) : null;
  const facts: Persona["facts"] = {
    grade: profile.grade,
    level: ex.level ?? null,
    curriculum: ex.curriculum ?? null,
    subjects: ((subjects.data ?? []) as { name: string }[]).map((s) => s.name),
    nextExam: e ? { title: e.title, subject: e.subjects?.name ?? null, days: daysBetween(today, e.exam_date) } : null,
    overdue: overdue.count ?? 0,
    quizAverage,
    quizCount: qs.length,
    weakTopics: ((topics.data ?? []) as { title: string }[]).map((t) => t.title),
  };

  const rules: Rule[] = [];
  const add = (r: Rule) => rules.push(r);
  if (facts.nextExam && facts.nextExam.days <= 7)
    add({ key: "exam_mode", title: "Exam mode", why: `${facts.nextExam.title} is in ${facts.nextExam.days} ${facts.nextExam.days === 1 ? "day" : "days"} (switches on 7 days before a test).`, does: ["The test countdown moves to the top of Today.", "Practice tests start on Hard (25 s per question).", "Pal's answers focus on that test."] });
  if (facts.overdue >= 2)
    add({ key: "behind", title: "Catch-up first", why: `${facts.overdue} pieces of homework are overdue (switches on at 2).`, does: ["Overdue work shows first on Today.", "Pal keeps suggestions short so you can clear the backlog."] });
  if (facts.quizCount >= 3 && quizAverage !== null && quizAverage >= 80)
    add({ key: "strong", title: "Harder questions", why: `Your last ${facts.quizCount} quizzes averaged ${quizAverage}% (switches on at 80%).`, does: ["Practice tests start on Hard.", "Pal's quizzes ask more exam-style questions."] });
  if (facts.quizCount >= 3 && quizAverage !== null && quizAverage < 50)
    add({ key: "struggling", title: "Smaller steps", why: `Your last ${facts.quizCount} quizzes averaged ${quizAverage}% (switches on under 50%).`, does: ["Pal explains in smaller steps with more examples.", "Quizzes stay on Normal so you get more time."] });
  if (facts.grade !== null && facts.grade <= 8)
    add({ key: "young", title: "Simpler wording", why: `You're in Grade ${facts.grade} (switches on for Grade 8 and below).`, does: ["Pal uses short sentences and everyday words.", "Focus sessions are suggested at 15 to 20 minutes."] });
  if ((facts.level && SENIOR.has(facts.level)) || (facts.grade !== null && facts.grade >= 9))
    add({ key: "senior", title: facts.level && LEVEL_NAME[facts.level] ? `${LEVEL_NAME[facts.level]} mode` : "Exam-year mode", why: facts.level && LEVEL_NAME[facts.level] ? `You chose ${LEVEL_NAME[facts.level]}.` : `You're in Grade ${facts.grade} (switches on from Grade 9).`, does: ["Past papers and exam technique show up first.", "Pal uses mark-scheme language: command words, marks per point."] });
  const on: Persona["on"] = Object.fromEntries(rules.map((r) => [r.key, true]));

  // The brief that goes into AI prompts. Facts only (no name), so nothing personal leaves our server.
  const lines = [
    facts.grade ? `Grade ${facts.grade}` : null,
    facts.level ? `studying ${LEVEL_NAME[facts.level] ?? facts.level}` : null,
    facts.subjects.length ? `subjects: ${facts.subjects.slice(0, 10).join(", ")}` : null,
    facts.nextExam ? `next test: ${facts.nextExam.title} in ${facts.nextExam.days} days` : null,
    facts.weakTopics.length ? `topics not covered yet: ${facts.weakTopics.join(", ")}` : null,
    quizAverage !== null ? `recent quiz average ${quizAverage}%` : null,
    facts.overdue ? `${facts.overdue} overdue tasks` : null,
  ].filter(Boolean);
  const style = [
    on.young ? "Use short sentences and everyday words a 12-year-old understands." : null,
    on.senior ? "Use exam language (command words, marks) where it helps." : null,
    on.struggling ? "Explain in small steps with a simple example; be encouraging." : null,
    on.strong ? "They're doing well: you can be more challenging." : null,
    on.exam_mode ? "A test is close: keep it focused on what will help in that test." : null,
    on.behind ? "They're behind on homework: keep it short and practical." : null,
  ].filter(Boolean);
  const brief = lines.length || style.length ? `About this student: ${lines.join("; ")}.${style.length ? ` How to answer: ${style.join(" ")}` : ""} Use these facts quietly to fit your answer; don't list or repeat them (never mention scores or averages unless asked).` : "";
  return { facts, rules, on, brief };
}

/** Adds the student brief to the first system message. Use on every AI call. */
export function personalise(messages: ChatMessage[], brief: string): ChatMessage[] {
  if (!brief) return messages;
  const i = messages.findIndex((m) => m.role === "system");
  if (i < 0) return [{ role: "system", content: brief }, ...messages];
  const m = messages[i];
  return messages.map((x, j) => (j === i && typeof m.content === "string" ? { ...m, content: `${m.content}\n\n${brief}` } : x));
}
