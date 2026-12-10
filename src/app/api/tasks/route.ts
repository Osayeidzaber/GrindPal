import { z } from "zod";
import type { NextRequest } from "next/server";
import { assertOwned, check, HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { isoDate, TaskInput } from "@/lib/validators";

const Body = z.object({
  diaryEntryId: z.uuid().optional(),
  tasks: z.array(TaskInput).max(50).default([]),
  exams: z.array(z.object({ title: z.string().trim().min(1).max(200), subject_id: z.uuid().nullable().optional(), exam_date: isoDate })).max(20).default([]),
});

const SELECT = "id, title, notes, type, status, due_date, planned_for, est_minutes, priority, source, position, completed_at, parent_task_id, subject_id, created_at, subjects(name, color)";

/** List tasks. Filters: ?status=todo|in_progress|done|open &subject=<id> &from=YYYY-MM-DD &to=YYYY-MM-DD */
export const GET = route(async (request: NextRequest) => {
  const { db, user } = await requireStudent();
  const p = request.nextUrl.searchParams;
  let q = db.from("tasks").select(SELECT).eq("user_id", user.id).order("due_date", { ascending: true, nullsFirst: false }).order("position").limit(300);
  const status = p.get("status");
  if (status === "open") q = q.neq("status", "done");
  else if (status && ["todo", "in_progress", "done"].includes(status)) q = q.eq("status", status);
  const subject = p.get("subject");
  if (subject) {
    if (!z.uuid().safeParse(subject).success) throw new HttpError(400, "Bad subject id.");
    q = q.eq("subject_id", subject);
  }
  const from = p.get("from");
  const to = p.get("to");
  if (from && isoDate.safeParse(from).success) q = q.gte("due_date", from);
  if (to && isoDate.safeParse(to).success) q = q.lte("due_date", to);
  return Response.json({ tasks: check(await q, "load tasks") });
});

/** Save several tasks/exams at once (e.g. the confirmed result of a diary scan) or a single new task. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  if (!body.tasks.length && !body.exams.length) throw new HttpError(400, "Nothing to save.");

  await assertOwned(db, "subjects", user.id, [...body.tasks.map((t) => t.subject_id), ...body.exams.map((e) => e.subject_id)]);
  await assertOwned(db, "tasks", user.id, body.tasks.map((t) => t.parent_task_id));
  await assertOwned(db, "diary_entries", user.id, [body.diaryEntryId]);

  const tasks = body.tasks.length
    ? check(await db.from("tasks").insert(body.tasks.map((t) => ({ ...t, user_id: user.id, diary_entry_id: body.diaryEntryId ?? null }))).select(SELECT), "save tasks")
    : [];
  const exams = body.exams.length
    ? check(await db.from("exams").insert(body.exams.map((e) => ({ ...e, user_id: user.id }))).select("id, title, exam_date, subject_id"), "save exams")
    : [];
  return Response.json({ tasks, exams }, { status: 201 });
});
