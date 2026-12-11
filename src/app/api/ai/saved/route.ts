import { check, requireStudent, route } from "@/lib/api";

/** "Saved by Pal": AI answers kept on this account. Filter by ?subject=<id>, ?exam=<id>, ?feature=<name>. Reading never calls the AI. */
export const GET = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const q = new URL(request.url).searchParams;
  let sel = db.from("ai_saved").select("id, feature, title, subject_id, exam_id, result, created_at, subjects(name)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(Math.min(50, Number(q.get("limit")) || 20));
  if (q.get("subject")) sel = sel.eq("subject_id", q.get("subject")!);
  if (q.get("exam")) sel = sel.eq("exam_id", q.get("exam")!);
  if (q.get("feature")) sel = sel.eq("feature", q.get("feature")!);
  return Response.json({ saved: check(await sel, "load saved answers") ?? [] });
});

export const DELETE = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const id = new URL(request.url).searchParams.get("id");
  if (id) check(await db.from("ai_saved").delete().eq("id", id).eq("user_id", user.id), "delete saved answer");
  return Response.json({ ok: true });
});
