import type { NextRequest } from "next/server";
import { z } from "zod";
import { assertOwned, check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";

export const DELETE = route(async (_request: NextRequest, ctx: RouteContext<"/api/exams/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("exams").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the exam");
  if (!rows?.length) throw new HttpError(404, "Exam not found.");
  return Response.json({ ok: true });
});

const Patch = z
  .object({ title: z.string().trim().min(1).max(200), exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), subject_id: z.uuid().nullable(), topic_ids: z.array(z.uuid()).max(50) })
  .partial()
  .strict();

/** Edit an exam: rename it, move the date, change its subject, or set the chapters it covers (topic_ids). */
export const PATCH = route(async (request: NextRequest, ctx: RouteContext<"/api/exams/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  if (body.topic_ids) await assertOwned(db, "syllabus_topics", user.id, body.topic_ids);
  const rows = check(await db.from("exams").update(body).eq("id", id).eq("user_id", user.id).select("id"), "save the exam");
  if (!rows?.length) throw new HttpError(404, "Exam not found.");
  return Response.json({ ok: true });
});
