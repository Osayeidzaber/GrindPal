import { z } from "zod";
import { assertOwned, check, HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { isoDate } from "@/lib/validators";

const SELECT = "id, subject_id, doc_id, board, code, year, session, paper, score, max_score, minutes, limit_minutes, thresholds, mistakes, done_on, created_at, subjects(name, color)";

/** Past papers done, newest first. */
export const GET = route(async () => {
  const { db, user } = await requireStudent();
  return Response.json({ papers: check(await db.from("past_papers").select(SELECT).eq("user_id", user.id).order("done_on", { ascending: false }).order("created_at", { ascending: false }).limit(300), "load past papers") });
});

const Grade = z.enum(["A*", "A", "B", "C", "D", "E", "U", "9", "8", "7", "6", "5", "4"]);
export const PaperInput = z.object({
  subject_id: z.uuid().nullable().optional(),
  board: z.enum(["cambridge", "edexcel", "national_bd", "other"]).default("cambridge"),
  code: z.string().trim().max(20).nullable().optional(),
  year: z.number().int().min(2000).max(2100),
  session: z.enum(["may_june", "oct_nov", "feb_mar", "jan", "annual", "test", "other"]),
  doc_id: z.uuid().nullable().optional(),
  paper: z.string().trim().min(1).max(60),
  score: z.number().min(0).max(1000).nullable().optional(),
  max_score: z.number().positive().max(1000),
  minutes: z.number().int().min(1).max(600).nullable().optional(),
  limit_minutes: z.number().int().min(1).max(600).nullable().optional(),
  thresholds: z.partialRecord(Grade, z.number().min(0).max(1000)).default({}),
  mistakes: z.array(z.object({ topic: z.string().trim().min(1).max(80), note: z.string().trim().max(300).default(""), marks: z.number().min(0).max(100).default(1) })).max(40).default([]),
  done_on: isoDate.optional(),
});

export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, PaperInput);
  if (body.score != null && body.score > body.max_score) throw new HttpError(400, "Your score can't be more than the total marks.");
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  await assertOwned(db, "study_papers", user.id, [body.doc_id]);
  const paper = check(await db.from("past_papers").insert({ ...body, user_id: user.id }).select(SELECT).single(), "save the paper");
  return Response.json({ paper }, { status: 201 });
});
