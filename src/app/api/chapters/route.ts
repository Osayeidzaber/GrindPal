import { z } from "zod";
import { assertOwned, check, HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { chaptersToRevise, loadChapters } from "@/lib/chapters";

/**
 * GET /api/chapters?subject=<id>&exam=<id>
 * Chapters with progress (status, % read, minutes, last studied, mastery, exams covering it) + per-subject rollup.
 * With `exam`: only that exam's chapters, weakest first, each with a `reason` (rules, no AI).
 */
export const GET = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const url = new URL(request.url);
  const subject = z.uuid().optional().safeParse(url.searchParams.get("subject") ?? undefined);
  const exam = z.uuid().optional().safeParse(url.searchParams.get("exam") ?? undefined);
  if (!subject.success || !exam.success) throw new HttpError(400, "Bad id.");
  const { chapters, subjects } = await loadChapters(db, user.id, subject.data);
  if (!exam.data) return Response.json({ chapters, subjects });
  const row = check(await db.from("exams").select("id, topic_ids, subject_id").eq("id", exam.data).eq("user_id", user.id).maybeSingle(), "load the exam");
  if (!row) throw new HttpError(404, "Exam not found.");
  const ids: string[] = row.topic_ids ?? [];
  // No chapters picked for the exam → treat the whole subject as covered by it.
  const pool = ids.length ? chapters.filter((c) => ids.includes(c.id)) : chapters.filter((c) => c.subject_id === row.subject_id && !c.parent_id);
  return Response.json({ chapters: chaptersToRevise(pool), subjects, examId: row.id, allChapters: !ids.length });
});

const Item = z.object({ title: z.string().trim().min(1).max(200), topics: z.array(z.string().trim().min(1).max(200)).max(40).default([]) });
const Body = z.object({
  subjectId: z.uuid(),
  chapters: z.array(Item).min(1).max(80),
  replace: z.boolean().default(false),
  source: z.enum(["manual", "scan", "setup"]).default("manual"),
});

/** Save a checked chapter list (from /api/syllabus/scan or typed). `replace` clears the subject's old chapters first. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, [body.subjectId]);
  if (body.replace) check(await db.from("syllabus_topics").delete().eq("user_id", user.id).eq("subject_id", body.subjectId).select("id"), "clear old chapters");
  const last = body.replace
    ? null
    : check(await db.from("syllabus_topics").select("position").eq("user_id", user.id).eq("subject_id", body.subjectId).order("position", { ascending: false }).limit(1).maybeSingle(), "load chapters");
  let pos = (last?.position ?? -1) + 1;
  const parents = check(
    await db
      .from("syllabus_topics")
      .insert(body.chapters.map((c) => ({ user_id: user.id, subject_id: body.subjectId, title: c.title, position: pos++, source: body.source })))
      .select("id, title, position"),
    "save chapters",
  ) ?? [];
  const subs = body.chapters.flatMap((c, i) => c.topics.map((t, j) => ({ user_id: user.id, subject_id: body.subjectId, parent_id: parents[i]?.id, title: t, position: j, source: body.source })));
  if (subs.length) check(await db.from("syllabus_topics").insert(subs.filter((s) => s.parent_id)).select("id"), "save topics");
  const { chapters, subjects } = await loadChapters(db, user.id, body.subjectId);
  return Response.json({ chapters, subjects }, { status: 201 });
});
