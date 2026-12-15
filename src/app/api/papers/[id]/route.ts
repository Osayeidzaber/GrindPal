import type { NextRequest } from "next/server";
import { assertOwned, check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";
import { PaperInput } from "../route";

const Patch = PaperInput.partial().strict();

export const PATCH = route(async (request: NextRequest, ctx: RouteContext<"/api/papers/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  if (body.score != null && body.max_score != null && body.score > body.max_score) throw new HttpError(400, "Your score can't be more than the total marks.");
  const rows = check(await db.from("past_papers").update(body).eq("id", id).eq("user_id", user.id).select("id"), "save the paper");
  if (!rows?.length) throw new HttpError(404, "Paper not found.");
  return Response.json({ ok: true });
});

export const DELETE = route(async (_request: NextRequest, ctx: RouteContext<"/api/papers/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("past_papers").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the paper");
  if (!rows?.length) throw new HttpError(404, "Paper not found.");
  return Response.json({ ok: true });
});
