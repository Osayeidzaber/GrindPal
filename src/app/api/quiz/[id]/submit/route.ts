import { z } from "zod";
import type { NextRequest } from "next/server";
import { HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";

const Body = z.object({
  answers: z.array(z.number().int().min(0).max(3).nullable()).max(20),
  timeTakenS: z.number().int().min(0).max(36_000).optional(),
});

/** Graded inside the database (submit_quiz), attempt saved, THEN answers + explanations are revealed. */
export const POST = route(async (request: NextRequest, ctx: RouteContext<"/api/quiz/[id]/submit">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);

  const { data, error } = await db.rpc("submit_quiz", { p_quiz: id, p_answers: body.answers, p_time_taken_s: body.timeTakenS ?? null });
  if (error) {
    console.error("[quiz] submit", error);
    throw new HttpError(/not found/i.test(error.message) ? 404 : 400, "Could not submit this quiz.");
  }

  const result = data as {
    attempt_id: string;
    score: number;
    total: number;
    questions: { question: string; options: string[]; answer_index: number; explanation: string; wrong_reasons?: string[]; topic?: string }[];
  };
  const review = result.questions.map((q, i) => {
    const chosen = body.answers[i] ?? null;
    return { ...q, chosen, correct: chosen === q.answer_index, whyWrong: chosen !== null && chosen !== q.answer_index ? (q.wrong_reasons?.[chosen] ?? null) : null };
  });
  // Topics with mistakes → what to revise next
  const weakTopics = [...new Set(review.filter((r) => !r.correct && r.topic).map((r) => r.topic as string))];
  // Mistakes feed the subject's Study space: each weak topic becomes a topic there (skipped if it already exists).
  let addedTopics: string[] = [];
  if (weakTopics.length) {
    try {
      const { data: quiz } = await db.from("quizzes").select("subject_id, topics").eq("id", id).eq("user_id", user.id).maybeSingle();
      if (quiz?.subject_id) {
        const { data: have } = await db.from("syllabus_topics").select("id, title, position, parent_id").eq("subject_id", quiz.subject_id).eq("user_id", user.id);
        const seen = new Set((have ?? []).map((t) => t.title.toLowerCase()));
        let pos = (have ?? []).reduce((m, t) => Math.max(m, t.position + 1), 0);
        // If the subject has a syllabus, a missed topic goes under the chapter the test was on (never a new chapter).
        const chapters = (have ?? []).filter((t) => !t.parent_id);
        const named = ((quiz.topics ?? []) as string[]).map((t) => t.toLowerCase());
        const parent = chapters.find((c) => named.includes(c.title.toLowerCase()))?.id ?? null;
        const hasSyllabus = chapters.length > 0;
        const rows = hasSyllabus && !parent ? [] : weakTopics.map((t) => t.trim().slice(0, 200)).filter((t) => t && !seen.has(t.toLowerCase()))
          .map((title) => ({ user_id: user.id, subject_id: quiz.subject_id as string, title, position: pos++, parent_id: parent }));
        if (rows.length && !(await db.from("syllabus_topics").insert(rows)).error) addedTopics = rows.map((r) => r.title);
      }
    } catch (e) { console.error("[quiz] weak topics", e); }
  }

  return Response.json({
    addedTopics,
    attemptId: result.attempt_id,
    score: result.score,
    total: result.total,
    percent: Math.round((100 * result.score) / Math.max(1, result.total)),
    weakTopics,
    review,
  });
});
