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
  const { db } = await requireStudent();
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
    questions: { question: string; options: string[]; answer_index: number; explanation: string; topic?: string }[];
  };
  const review = result.questions.map((q, i) => ({ ...q, chosen: body.answers[i] ?? null, correct: body.answers[i] === q.answer_index }));
  // Topics with mistakes → what to revise next
  const weakTopics = [...new Set(review.filter((r) => !r.correct && r.topic).map((r) => r.topic as string))];

  return Response.json({
    attemptId: result.attempt_id,
    score: result.score,
    total: result.total,
    percent: Math.round((100 * result.score) / Math.max(1, result.total)),
    weakTopics,
    review,
  });
});
