import { z } from "zod";
import { check, HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { hexColor } from "@/lib/validators";

/** My Subjects: each subject with its topics, open task count and timetable slots. */
export const GET = route(async () => {
  const { db, user } = await requireStudent();
  const [subjects, topics, tasks, slots] = await Promise.all([
    db.from("subjects").select("id, name, color, icon, position, target_percent").eq("user_id", user.id).order("position"),
    db.from("syllabus_topics").select("id, subject_id, title, status, position").eq("user_id", user.id).order("position"),
    db.from("tasks").select("subject_id").eq("user_id", user.id).neq("status", "done"),
    db.from("timetable_slots").select("id, subject_id, day_of_week, start_time, end_time, room").eq("user_id", user.id).order("day_of_week").order("start_time"),
  ]);
  // Study-space columns load on their own so this keeps working before migration 20261222000000 is applied.
  const extra = await db.from("subjects").select("id, level, syllabus_code").eq("user_id", user.id);
  const extraRows = (extra.error ? [] : extra.data ?? []) as { id: string; level: string | null; syllabus_code: string | null }[];
  const topicRows = check(topics, "load topics") ?? [];
  const taskRows = check(tasks, "load tasks") ?? [];
  const slotRows = check(slots, "load timetable") ?? [];
  return Response.json({
    subjects: (check(subjects, "load subjects") ?? []).map((s) => {
      const mine = topicRows.filter((t) => t.subject_id === s.id);
      return {
        ...s,
        level: extraRows.find((x) => x.id === s.id)?.level ?? null,
        syllabus_code: extraRows.find((x) => x.id === s.id)?.syllabus_code ?? null,
        topics: mine,
        coveredPercent: mine.length ? Math.round((100 * mine.filter((t) => t.status === "covered").length) / mine.length) : null,
        openTasks: taskRows.filter((t) => t.subject_id === s.id).length,
        slots: slotRows.filter((x) => x.subject_id === s.id),
      };
    }),
  });
});

const Body = z.object({
  name: z.string().trim().min(1).max(60),
  color: hexColor.optional(),
  icon: z.string().max(40).optional(),
  target_percent: z.number().int().min(1).max(100).optional(),
  level: z.enum(["igcse", "o_level", "as_level", "a_level", "ssc", "hsc", "ib", "other"]).nullable().optional(),
  syllabus_code: z.string().trim().min(1).max(20).nullable().optional(),
});

export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  const { data, error } = await db.from("subjects").insert({ ...body, user_id: user.id }).select().single();
  if (error) {
    if (error.code === "23505") throw new HttpError(409, "You already have a subject with that name.");
    throw new HttpError(500, "Could not add the subject.");
  }
  return Response.json({ subject: data }, { status: 201 });
});
