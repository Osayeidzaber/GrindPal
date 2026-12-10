import type { NextRequest } from "next/server";
import { check, HttpError, idParam, requireStudent, route } from "@/lib/api";

export const DELETE = route(async (_request: NextRequest, ctx: RouteContext<"/api/exams/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("exams").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the exam");
  if (!rows?.length) throw new HttpError(404, "Exam not found.");
  return Response.json({ ok: true });
});
