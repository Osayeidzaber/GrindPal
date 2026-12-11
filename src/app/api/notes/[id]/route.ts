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
  .object({ title: z.string().trim().min(1).max(120), content: z.string().max(20000), subject_id: z.uuid().nullable(), topic: z.string().trim().min(1).max(80).nullable(), parent_id: z.uuid().nullable(), paper_id: z.uuid().nullable(), review: z.enum(["again", "good", "easy"]) })
  .partial()
  .strict();

export const PATCH = route(async (request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  await assertOwned(db, "study_papers", user.id, [body.paper_id]);
  if (body.parent_id) {
    if (body.parent_id === id) throw new HttpError(400, "A page can't be inside itself.");
    await assertOwned(db, "notes", user.id, [body.parent_id]);
  }
  const { review, ...fields } = body;
  const update: Record<string, unknown> = { ...fields };
  if (review) {
    // Spaced review: boxes 1..5 = 1, 3, 7, 14, 30 days. "again" drops to box 1, "easy" skips a box.
    const cur = check(await db.from("notes").select("review_box").eq("id", id).eq("user_id", user.id).maybeSingle(), "load the note");
    if (!cur) throw new HttpError(404, "Note not found.");
    const box = review === "again" ? 1 : Math.min(5, ((cur as { review_box: number }).review_box || 0) + (review === "easy" ? 2 : 1));
    const days = [0, 1, 3, 7, 14, 30][box];
    update.review_box = box;
    update.next_review = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  }
  const note = check(await db.from("notes").update(update).eq("id", id).eq("user_id", user.id).select().maybeSingle(), "save the note");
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
