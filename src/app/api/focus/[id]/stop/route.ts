import type { NextRequest } from "next/server";
import { HttpError, idParam, requireStudent, route } from "@/lib/api";

/**
 * Stop a session (on Pause, on finish, or when the tab is hidden).
 * Minutes = database clock now − start, capped at 4 hours.
 */
export const POST = route(async (_request: NextRequest, ctx: RouteContext<"/api/focus/[id]/stop">) => {
  const id = idParam((await ctx.params).id);
  const { db } = await requireStudent();
  const { data, error } = await db.rpc("stop_focus", { p_id: id });
  if (error) throw new HttpError(404, "Timer not found or already stopped.");
  return Response.json({ minutes: data });
});
