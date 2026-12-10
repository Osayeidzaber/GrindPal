import { z } from "zod";
import type { NextRequest } from "next/server";
import { check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";
import { isoDate } from "@/lib/validators";

type Ctx = RouteContext<"/api/grades/[id]">;

const Patch = z
  .object({ name: z.string().trim().min(1).max(120), score: z.number().min(0), max_score: z.number().positive().max(10000), weight: z.number().positive().max(10), taken_on: isoDate })
  .partial()
  .strict();

export const PATCH = route(async (request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  const { data, error } = await db.from("assessments").update(body).eq("id", id).eq("user_id", user.id).select().maybeSingle();
  if (error?.code === "23514") throw new HttpError(400, "Check the score is not more than the maximum.");
  if (error) {
    console.error("[grades] update", error);
    throw new HttpError(500, "Couldn't save the mark. Try again.");
  }
  if (!data) throw new HttpError(404, "Mark not found.");
  return Response.json({ assessment: data });
});

export const DELETE = route(async (_request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("assessments").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the mark");
  if (!rows?.length) throw new HttpError(404, "Mark not found.");
  return Response.json({ ok: true });
});
