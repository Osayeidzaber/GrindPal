import type { NextRequest } from "next/server";
import { check, HttpError, idParam, requireStudent, route } from "@/lib/api";

/** Take a quiz again: questions WITHOUT answers. */
export const GET = route(async (_request: NextRequest, ctx: RouteContext<"/api/quiz/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const quiz = check(
    await db.from("quizzes").select("id, subject_id, topics, mode, seconds_per_question, created_at").eq("id", id).eq("user_id", user.id).maybeSingle(),
    "load the quiz",
  );
  if (!quiz) throw new HttpError(404, "Quiz not found.");
  const { data: questions, error } = await db.rpc("quiz_questions_public", { p_quiz: id });
  if (error) throw new HttpError(500, "Could not load the questions.");
  return Response.json({ quiz: { ...quiz, questions } });
});
