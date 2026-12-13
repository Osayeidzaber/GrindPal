import { z } from "zod";
import { assertOwned, check, parseBody, requireStudent, route } from "@/lib/api";
import { isoDate } from "@/lib/validators";

/** Goals with live progress (computed by the database from tasks, focus time or quiz scores). */
export const GET = route(async () => {
  const { db, user } = await requireStudent();
  const rows = check(await db.from("goal_progress").select("*").eq("user_id", user.id).eq("archived", false).order("created_at"), "load goals") ?? [];
  return Response.json({
    goals: rows.map((g) => ({
      ...g,
      percent: Math.min(100, Math.round((100 * Number(g.current_value)) / Number(g.target))),
      completed: Number(g.current_value) >= Number(g.target),
    })),
  });
});

const Body = z
  .object({
    title: z.string().trim().min(3, "Give the goal a name (at least 3 letters).").max(120),
    /** tasks = finish N tasks · study_minutes = study N minutes (Focus) · quiz_score = reach N% · custom = count it yourself */
    kind: z.enum(["tasks", "study_minutes", "quiz_score", "custom"]),
    target: z.number().min(1, "The target must be at least 1.").max(100000),
    subject_id: z.uuid().nullable().optional(),
    period_start: isoDate.optional(),
    period_end: isoDate.optional(),
  })
  .refine((g) => g.kind !== "quiz_score" || g.target <= 100, "A quiz score goal is a percentage (max 100).")
  .refine((g) => !g.period_start || !g.period_end || g.period_end >= g.period_start, "End date must be after start date.");

export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  const goal = check(await db.from("goals").insert({ ...body, user_id: user.id }).select().single(), "save the goal");
  return Response.json({ goal }, { status: 201 });
});
