import { z } from "zod";
import type { NextRequest } from "next/server";
import { check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";

const Patch = z
  .object({ status: z.enum(["not_started", "in_progress", "covered"]), title: z.string().trim().min(1).max(200), position: z.number().int().min(0).max(1000), percent_read: z.number().int().min(0).max(100) })
  .partial()
  .strict();

/** Mark a chapter done / reading (status) or set % read; rename or reorder it. status and percent_read are kept in sync by a trigger. */
export const PATCH = route(async (request: NextRequest, ctx: RouteContext<"/api/topics/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  // The sync trigger re-derives status from percent_read, so stepping a chapter back must lower the % too,
  // or "Solid → Not yet" snaps straight back to covered.
  if (body.status && body.percent_read === undefined) {
    if (body.status === "not_started") body.percent_read = 0;
    if (body.status === "in_progress") {
      const cur = check(await db.from("syllabus_topics").select("percent_read").eq("id", id).eq("user_id", user.id).maybeSingle(), "load the topic");
      if (cur?.percent_read === 100) body.percent_read = 50;
    }
  }
  const topic = check(await db.from("syllabus_topics").update(body).eq("id", id).eq("user_id", user.id).select().maybeSingle(), "update the topic");
  if (!topic) throw new HttpError(404, "Topic not found.");
  return Response.json({ topic });
});

export const DELETE = route(async (_request: NextRequest, ctx: RouteContext<"/api/topics/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("syllabus_topics").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the topic");
  if (!rows?.length) throw new HttpError(404, "Topic not found.");
  return Response.json({ ok: true });
});
