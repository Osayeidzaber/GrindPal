import { z } from "zod";
import type { NextRequest } from "next/server";
import { assertOwned, check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";

type Ctx = RouteContext<"/api/notes/[id]">;

export const GET = route(async (_request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const note = check(await db.from("notes").select("*").eq("id", id).eq("user_id", user.id).maybeSingle(), "load the note");
  if (!note) throw new HttpError(404, "Note not found.");
  return Response.json({ note });
});

const Patch = z
  .object({ title: z.string().trim().min(1).max(120), content: z.string().max(20000), subject_id: z.uuid().nullable(), topic: z.string().trim().min(1).max(80).nullable() })
  .partial()
  .strict();

export const PATCH = route(async (request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  const note = check(await db.from("notes").update(body).eq("id", id).eq("user_id", user.id).select().maybeSingle(), "save the note");
  if (!note) throw new HttpError(404, "Note not found.");
  return Response.json({ note });
});

export const DELETE = route(async (_request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("notes").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the note");
  if (!rows?.length) throw new HttpError(404, "Note not found.");
  return Response.json({ ok: true });
});
