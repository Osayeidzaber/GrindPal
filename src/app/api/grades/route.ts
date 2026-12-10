import { z } from "zod";
import type { NextRequest } from "next/server";
import { assertOwned, check, parseBody, requireStudent, route } from "@/lib/api";
import { gradeSummary } from "@/lib/stats";
import { isoDate } from "@/lib/validators";

/**
 * Grade Tracker: per subject, current grade, predicted grade and what's needed on the next assessment.
 * ?nextWeight=2 → "what do I need" assumes the next assessment counts double.
 */
export const GET = route(async (request: NextRequest) => {
  const { db, user } = await requireStudent();
  const w = Number(request.nextUrl.searchParams.get("nextWeight") ?? 1);
  const nextWeight = Number.isFinite(w) && w > 0 && w <= 10 ? w : 1;
  return Response.json({ subjects: await gradeSummary(db, user.id, nextWeight) });
});

const Body = z
  .object({
    subject_id: z.uuid(),
    name: z.string().trim().min(1).max(120),
    score: z.number().min(0),
    max_score: z.number().positive().max(10000),
    weight: z.number().positive().max(10).default(1),
    taken_on: isoDate.optional(),
  })
  .refine((b) => b.score <= b.max_score, "Score can't be more than the maximum.");

/** Add a mark (test, mock, assignment). */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  const assessment = check(await db.from("assessments").insert({ ...body, user_id: user.id }).select().single(), "save the mark");
  return Response.json({ assessment }, { status: 201 });
});
