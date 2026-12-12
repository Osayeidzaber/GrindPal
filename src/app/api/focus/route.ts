import { z } from "zod";
import { check, HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { addDays, isoDateInTz } from "@/lib/schedule";

/** Focus mode: the open session (if any) and today's / this week's study minutes. */
export const GET = route(async () => {
  const { db, user, profile } = await requireStudent();
  const today = isoDateInTz(new Date(), profile.timezone);
  const rows =
    check(
      await db
        .from("focus_sessions")
        .select("id, task_id, subject_id, topic_id, started_at, ended_at, minutes, planned_minutes, note")
        .eq("user_id", user.id)
        .gte("started_at", `${addDays(today, -7)}T00:00:00Z`)
        .order("started_at", { ascending: false }),
      "load focus sessions",
    ) ?? [];
  const day = (ts: string) => isoDateInTz(new Date(ts), profile.timezone);
  const done = rows.filter((r) => r.ended_at);
  return Response.json({
    open: rows.find((r) => !r.ended_at) ?? null,
    todayMinutes: done.filter((r) => day(r.started_at) === today).reduce((s, r) => s + (r.minutes ?? 0), 0),
    weekMinutes: done.filter((r) => day(r.started_at) > addDays(today, -7)).reduce((s, r) => s + (r.minutes ?? 0), 0),
    sessions: done.slice(0, 20),
  });
});

const Body = z.object({ taskId: z.uuid().nullable().optional(), subjectId: z.uuid().nullable().optional(), topicId: z.uuid().nullable().optional(), minutes: z.number().int().min(1).max(240).optional() });

/** Start a session. The database records the start time (the browser can't fake it). */
export const POST = route(async (request: Request) => {
  const { db } = await requireStudent();
  const body = await parseBody(request, Body);
  const { data, error } = await db.rpc("start_focus", { p_task: body.taskId ?? null, p_subject: body.subjectId ?? null, p_topic: body.topicId ?? null });
  if (error) {
    console.error("[focus] start", error);
    throw new HttpError(500, "Could not start the timer.");
  }
  if (body.minutes) await db.from("focus_sessions").update({ planned_minutes: body.minutes }).eq("id", data);
  return Response.json({ sessionId: data }, { status: 201 });
});
