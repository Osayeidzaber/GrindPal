import { z } from "zod";
import type { NextRequest } from "next/server";
import { check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";
import { addDays, isoDateInTz } from "@/lib/schedule";

type Ctx = RouteContext<"/api/flashcards/[id]">;

// Leitner boxes: knew it → next box (seen less often); forgot → back to box 1 (tomorrow).
const GAP_DAYS = [1, 2, 4, 7, 14];

const Patch = z.union([
  z.object({ review: z.enum(["knew", "forgot"]) }).strict(),
  z.object({ front: z.string().trim().min(1).max(300), back: z.string().trim().min(1).max(600) }).partial().strict(),
]);

/** Review result ({review:"knew"|"forgot"}) or edit ({front, back}). */
export const PATCH = route(async (request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user, profile } = await requireStudent();
  const body = await parseBody(request, Patch);

  let update: Record<string, unknown> = body;
  if ("review" in body) {
    const card = check(await db.from("flashcards").select("box").eq("id", id).eq("user_id", user.id).maybeSingle(), "load the card");
    if (!card) throw new HttpError(404, "Card not found.");
    const box = body.review === "knew" ? Math.min(5, card.box + 1) : 1;
    update = { box, due_on: addDays(isoDateInTz(new Date(), profile.timezone), GAP_DAYS[box - 1]) };
  }
  const card = check(await db.from("flashcards").update(update).eq("id", id).eq("user_id", user.id).select().maybeSingle(), "update the card");
  if (!card) throw new HttpError(404, "Card not found.");
  return Response.json({ card });
});

export const DELETE = route(async (_request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("flashcards").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the card");
  if (!rows?.length) throw new HttpError(404, "Card not found.");
  return Response.json({ ok: true });
});
