import type { NextRequest } from "next/server";
import { check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";
import { DocInput } from "../route";

const Patch = DocInput.omit({ subject_id: true }).partial().strict();
type Ctx = RouteContext<"/api/study-papers/[id]">;

export const PATCH = route(async (request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  const rows = check(await db.from("study_papers").update(body).eq("id", id).eq("user_id", user.id).select("id"), "save the paper");
  if (!rows?.length) throw new HttpError(404, "Paper not found.");
  return Response.json({ ok: true });
});

/** Delete the paper and its file. Attempts stay (they keep the marks), just unlinked. */
export const DELETE = route(async (_request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("study_papers").delete().eq("id", id).eq("user_id", user.id).select("storage_path"), "delete the paper");
  if (!rows?.length) throw new HttpError(404, "Paper not found.");
  const path = (rows[0] as { storage_path: string | null }).storage_path;
  if (path) {
    const { error } = await db.storage.from("papers").remove([path]);
    if (error) console.error("[papers] delete file", error);
  }
  return Response.json({ ok: true });
});
