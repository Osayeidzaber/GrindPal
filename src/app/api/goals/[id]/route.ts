import { z } from "zod";
import type { NextRequest } from "next/server";
import { check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";
import { isoDate } from "@/lib/validators";

type Ctx = RouteContext<"/api/goals/[id]">;

const Patch = z
  .object({
    title: z.string().trim().min(1).max(120),
    target: z.number().positive().max(100000),
    manual_value: z.number().min(0).max(100000), // for custom goals
    period_start: isoDate,
    period_end: isoDate,
    archived: z.boolean(),
  })
  .partial()
  .strict();

export const PATCH = route(async (request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  const { data, error } = await db.from("goals").update(body).eq("id", id).eq("user_id", user.id).select().maybeSingle();
  if (error) throw new HttpError(400, "Check the dates and target.");
  if (!data) throw new HttpError(404, "Goal not found.");
  return Response.json({ goal: data });
});

export const DELETE = route(async (_request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("goals").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the goal");
  if (!rows?.length) throw new HttpError(404, "Goal not found.");
  return Response.json({ ok: true });
});
