import { z } from "zod";
import type { NextRequest } from "next/server";
import { assertOwned, check, HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { isoDateInTz } from "@/lib/schedule";

/** Flashcards. ?subject=<id>  ?due=1 → only cards due for review today. */
export const GET = route(async (request: NextRequest) => {
  const { db, user, profile } = await requireStudent();
  const p = request.nextUrl.searchParams;
  let q = db.from("flashcards").select("id, subject_id, topic, note_id, front, back, box, due_on, source").eq("user_id", user.id).order("due_on").limit(500);
  const subject = p.get("subject");
  if (subject) {
    if (!z.uuid().safeParse(subject).success) throw new HttpError(400, "Bad subject id.");
    q = q.eq("subject_id", subject);
  }
  const topic = p.get("topic");
  if (topic) q = q.eq("topic", topic.slice(0, 80));
  if (p.get("due") === "1") q = q.lte("due_on", isoDateInTz(new Date(), profile.timezone));
  return Response.json({ cards: check(await q, "load flashcards") });
});

const Card = z.object({
  front: z.string().trim().min(1).max(300),
  back: z.string().trim().min(1).max(600),
  subject_id: z.uuid().nullable().optional(),
  note_id: z.uuid().nullable().optional(),
  topic: z.string().trim().min(1).max(80).nullable().optional(),
  source: z.enum(["manual", "ai"]).default("manual"),
});
const Body = z.object({ cards: z.array(Card).min(1).max(30) });

/** Save cards (typed by hand, or the AI drafts the student kept). */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const { cards } = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, cards.map((c) => c.subject_id));
  await assertOwned(db, "notes", user.id, cards.map((c) => c.note_id));
  const saved = check(await db.from("flashcards").insert(cards.map((c) => ({ ...c, user_id: user.id }))).select(), "save flashcards");
  return Response.json({ cards: saved }, { status: 201 });
});
