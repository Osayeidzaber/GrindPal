import { z } from "zod";
import type { NextRequest } from "next/server";
import { HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";

const Patch = z
  .object({ note: z.string().trim().max(500).nullable(), planned_minutes: z.number().int().min(1).max(240) })
  .partial()
  .strict();

/** Save what the student did in a session, or its planned length. Times can't be changed. */
export const PATCH = route(async (request: NextRequest, ctx: RouteContext<"/api/focus/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  if (body.note === "") body.note = null;
  const { data, error } = await db.from("focus_sessions").update(body).eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
  if (error) throw new HttpError(500, "Could not save the session.");
  if (!data) throw new HttpError(404, "Session not found.");
  return Response.json({ ok: true });
});
