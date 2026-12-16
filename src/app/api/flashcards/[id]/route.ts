import { z } from "zod";
import type { NextRequest } from "next/server";
import { check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";
import { addDays, daysBetween, isoDateInTz } from "@/lib/schedule";
import { intervalDays, review } from "@/lib/fsrs";

type Ctx = RouteContext<"/api/flashcards/[id]">;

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
    const card = check(await db.from("flashcards").select("stability, difficulty, last_reviewed").eq("id", id).eq("user_id", user.id).maybeSingle(), "load the card");
    if (!card) throw new HttpError(404, "Card not found.");
    const today = isoDateInTz(new Date(), profile.timezone);
    const prev = card.stability && card.difficulty && card.last_reviewed ? { stability: card.stability, difficulty: card.difficulty } : null;
    const next = review(prev, prev ? daysBetween(card.last_reviewed!, today) : 0, body.review === "knew" ? 3 : 1);
    const gap = body.review === "knew" ? intervalDays(next.stability) : 1;
    update = { ...next, last_reviewed: today, due_on: addDays(today, gap), box: Math.min(5, Math.max(1, 1 + Math.floor(Math.log2(gap)))) };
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
