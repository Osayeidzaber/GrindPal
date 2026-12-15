import { check, requireStudent, route } from "@/lib/api";

type Q = { question: string; options: string[]; answer_index: number; explanation?: string; wrong_reasons?: string[]; topic?: string };

/**
 * Wrong answers (like Seneca's "wrong answers" list): every question the student got wrong in their last 40
 * submitted tests, newest first, minus any they later got right. Answers are only shown for tests already
 * submitted (the submit screen revealed them too). Rules only, no AI.
 */
export const GET = route(async () => {
  const { db } = await requireStudent(); // the function itself filters by auth.uid()
  // quizzes.questions is not readable directly (it holds the answers); this function returns it only for submitted tests.
  const rows = (check(await db.rpc("my_submitted_quizzes", { p_limit: 40 }), "load tests") ?? []) as { quiz_id: string; subject_id: string | null; answers: (number | null)[]; questions: Q[]; attempted_at: string }[];
  const subjectIds = [...new Set(rows.map((r) => r.subject_id).filter(Boolean))] as string[];
  const subjects = subjectIds.length ? ((check(await db.from("subjects").select("id, name, color").in("id", subjectIds), "load subjects") ?? []) as { id: string; name: string; color: string | null }[]) : [];
  const subjectById = new Map(subjects.map((x) => [x.id, x]));

  const key = (q: string) => q.toLowerCase().replace(/\s+/g, " ").trim();
  const settled = new Set<string>(); // newest result per question wins
  const wrong: { question: string; options: string[]; chosen: number | null; answer: number; explanation: string; whyWrong: string | null; topic: string | null; subject: { id: string; name: string; color: string | null } | null; at: string }[] = [];
  for (const a of rows) {
    (a.questions ?? []).forEach((q, i) => {
      const k = key(q.question);
      if (settled.has(k)) return;
      settled.add(k);
      const chosen = a.answers?.[i] ?? null;
      if (chosen === q.answer_index) return;
      wrong.push({
        question: q.question, options: q.options, chosen, answer: q.answer_index, explanation: q.explanation ?? "",
        whyWrong: chosen !== null ? (q.wrong_reasons?.[chosen] ?? null) : null,
        topic: q.topic ?? null, subject: a.subject_id ? subjectById.get(a.subject_id) ?? null : null, at: a.attempted_at,
      });
    });
  }
  return Response.json({ wrong: wrong.slice(0, 60), total: wrong.length });
});
