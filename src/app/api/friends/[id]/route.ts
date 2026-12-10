import { z } from "zod";
import type { NextRequest } from "next/server";
import { HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";

type Ctx = RouteContext<"/api/friends/[id]">;

const Body = z.object({ accept: z.boolean() });

/** Accept or decline a friend request from user :id. */
export const POST = route(async (request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db } = await requireStudent();
  const { accept } = await parseBody(request, Body);
  const { data, error } = await db.rpc("respond_friend_request", { p_requester: id, p_accept: accept });
  if (error || !data) throw new HttpError(404, "Request not found.");
  return Response.json({ ok: true, accepted: accept });
});

/** Remove a friend (or cancel a request). */
export const DELETE = route(async (_request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db } = await requireStudent();
  const { data, error } = await db.rpc("remove_friend", { p_other: id });
  if (error || !data) throw new HttpError(404, "Friend not found.");
  return Response.json({ ok: true });
});
