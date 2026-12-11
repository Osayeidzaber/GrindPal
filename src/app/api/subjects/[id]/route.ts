import { z } from "zod";
import type { NextRequest } from "next/server";
import { check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";
import { hexColor } from "@/lib/validators";

const Patch = z
  .object({
    name: z.string().trim().min(1).max(60),
    color: hexColor,
    icon: z.string().max(40).nullable(),
    position: z.number().int().min(0).max(1000),
    target_percent: z.number().int().min(1).max(100).nullable(),
    weekly_minutes_target: z.number().int().min(0).max(3000),
    level: z.enum(["igcse", "o_level", "as_level", "a_level", "ssc", "hsc", "ib", "other"]).nullable(),
    syllabus_code: z.string().trim().min(1).max(20).nullable(),
  })
  .partial()
  .strict();

export const PATCH = route(async (request: NextRequest, ctx: RouteContext<"/api/subjects/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  const { data, error } = await db.from("subjects").update(body).eq("id", id).eq("user_id", user.id).select().maybeSingle();
  if (error) throw new HttpError(error.code === "23505" ? 409 : 500, error.code === "23505" ? "Name already used." : "Could not update the subject.");
  if (!data) throw new HttpError(404, "Subject not found.");
  return Response.json({ subject: data });
});

/** Deletes the subject with its timetable slots, topics and grades; tasks/notes stay (unlinked). */
export const DELETE = route(async (_request: NextRequest, ctx: RouteContext<"/api/subjects/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("subjects").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the subject");
  if (!rows?.length) throw new HttpError(404, "Subject not found.");
  return Response.json({ ok: true });
});
