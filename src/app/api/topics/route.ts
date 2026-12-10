import { z } from "zod";
import { assertOwned, check, parseBody, requireStudent, route } from "@/lib/api";

const Body = z.object({
  subject_id: z.uuid(),
  titles: z.array(z.string().trim().min(1).max(200)).min(1).max(30),
});

/** Add topics to a subject bit by bit (no syllabus upload needed). Duplicates of existing topics are skipped. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  const existing = check(await db.from("syllabus_topics").select("title, position").eq("subject_id", body.subject_id).eq("user_id", user.id), "load topics") ?? [];
  const seen = new Set(existing.map((t) => t.title.toLowerCase()));
  let pos = existing.reduce((m, t) => Math.max(m, t.position + 1), 0);
  const rows = [...new Set(body.titles)]
    .filter((t) => !seen.has(t.toLowerCase()))
    .map((title) => ({ user_id: user.id, subject_id: body.subject_id, title, position: pos++ }));
  const topics = rows.length ? check(await db.from("syllabus_topics").insert(rows).select("id, title, status"), "save topics") : [];
  return Response.json({ topics }, { status: 201 });
});
