import { z } from "zod";
import type { NextRequest } from "next/server";
import { assertOwned, check, HttpError, parseBody, requireStudent, route } from "@/lib/api";

export const DOC_SELECT = "id, subject_id, kind, title, year, session, code, max_score, limit_minutes, url, file_name, file_size, mime, topics, created_at";

/** Stored papers (past papers, tests, mark schemes, worksheets). ?subject=<id> to filter. */
export const GET = route(async (request: NextRequest) => {
  const { db, user } = await requireStudent();
  const subject = request.nextUrl.searchParams.get("subject");
  let q = db.from("study_papers").select(DOC_SELECT).eq("user_id", user.id).order("year", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(400);
  if (subject) {
    if (!z.uuid().safeParse(subject).success) throw new HttpError(400, "Bad subject id.");
    q = q.eq("subject_id", subject);
  }
  return Response.json({ docs: check(await q, "load papers") });
});

export const DocInput = z.object({
  subject_id: z.uuid(),
  kind: z.enum(["past_paper", "test_paper", "mark_scheme", "worksheet"]).default("past_paper"),
  title: z.string().trim().min(1).max(120),
  year: z.number().int().min(1990).max(2100).nullable().optional(),
  session: z.string().trim().min(1).max(30).nullable().optional(),
  code: z.string().trim().min(1).max(20).nullable().optional(),
  max_score: z.number().positive().max(1000).nullable().optional(),
  limit_minutes: z.number().int().min(1).max(600).nullable().optional(),
  url: z.url({ protocol: /^https?$/ }).max(600).nullable().optional(),
  topics: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
});

/** Save a paper by link (or with no file, just to track it). Files go through /upload. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, DocInput);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  const doc = check(await db.from("study_papers").insert({ ...body, user_id: user.id }).select(DOC_SELECT).single(), "save the paper");
  return Response.json({ doc }, { status: 201 });
});
