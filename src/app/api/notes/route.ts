import { z } from "zod";
import type { NextRequest } from "next/server";
import { assertOwned, check, HttpError, parseBody, requireStudent, route } from "@/lib/api";

/** My Learning → notes. ?subject=<id> to filter. */
export const GET = route(async (request: NextRequest) => {
  const { db, user } = await requireStudent();
  const subject = request.nextUrl.searchParams.get("subject");
  let q = db.from("notes").select("id, subject_id, topic, title, content, summary, created_at, updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(200);
  if (subject) {
    if (!z.uuid().safeParse(subject).success) throw new HttpError(400, "Bad subject id.");
    q = q.eq("subject_id", subject);
  }
  return Response.json({ notes: check(await q, "load notes") });
});

const Body = z.object({ title: z.string().trim().min(1).max(120), content: z.string().max(20000).default(""), subject_id: z.uuid().nullable().optional(), topic: z.string().trim().min(1).max(80).nullable().optional() });

export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  const note = check(await db.from("notes").insert({ ...body, user_id: user.id }).select().single(), "save the note");
  return Response.json({ note }, { status: 201 });
});
