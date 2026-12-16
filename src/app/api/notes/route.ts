import { z } from "zod";
import type { NextRequest } from "next/server";
import { assertOwned, check, HttpError, parseBody, requireStudent, route, sha256 } from "@/lib/api";
import { noteSummary } from "@/lib/ai/schemas";

/** My Learning → notes. ?subject=<id> to filter. */
export const GET = route(async (request: NextRequest) => {
  const { db, user } = await requireStudent();
  const subject = request.nextUrl.searchParams.get("subject");
  if (subject && !z.uuid().safeParse(subject).success) throw new HttpError(400, "Bad subject id.");
  const run = (cols: string) => {
    let q = db.from("notes").select(cols).eq("user_id", user.id).order("updated_at", { ascending: false }).limit(200);
    if (subject) q = q.eq("subject_id", subject);
    return q;
  };
  const base = "id, subject_id, topic, title, content, summary, created_at, updated_at";
  let res = await run(`${base}, parent_id, paper_id, review_box, next_review`);
  if (res.error) res = await run(base); // study-space columns not migrated yet (20261222000000)
  return Response.json({ notes: check(res, "load notes") });
});

const Body = z.object({ title: z.string().trim().min(1).max(120), content: z.string().max(20000).default(""), subject_id: z.uuid().nullable().optional(), topic: z.string().trim().min(1).max(80).nullable().optional(), parent_id: z.uuid().nullable().optional(), paper_id: z.uuid().nullable().optional(), summary: noteSummary.optional() });

export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  await assertOwned(db, "notes", user.id, [body.parent_id]);
  await assertOwned(db, "study_papers", user.id, [body.paper_id]);
  const { summary, ...fields } = body;
  const note = check(await db.from("notes").insert({ ...fields, user_id: user.id, ...(summary && fields.content ? { summary, summary_hash: sha256(fields.content) } : {}) }).select().single(), "save the note");
  return Response.json({ note }, { status: 201 });
});
