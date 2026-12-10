import type { NextRequest } from "next/server";
import { HttpError, idParam, requireUser, route } from "@/lib/api";

type Ctx = RouteContext<"/api/guardians/[id]">;

/** Remove a student ↔ parent/teacher link. Either side may do this (RLS: only links you are part of). */
export const DELETE = route(async (_request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db } = await requireUser();
  const { data, error } = await db.from("guardian_links").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new HttpError(404, "Link not found.");
  return Response.json({ ok: true });
});
