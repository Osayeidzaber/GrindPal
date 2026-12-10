import type { NextRequest } from "next/server";
import { assertOwned, check, HttpError, idParam, parseBody, requireStudent, route } from "@/lib/api";
import { TaskPatch as Patch } from "@/lib/validators";

/** Edit a task: tick done, rename, move date, reorder… */
export const PATCH = route(async (request: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  await assertOwned(db, "tasks", user.id, [body.parent_task_id]);
  if (body.parent_task_id === id) throw new HttpError(400, "A task can't be its own sub-task.");
  const task = check(await db.from("tasks").update(body).eq("id", id).eq("user_id", user.id).select().maybeSingle(), "update the task");
  if (!task) throw new HttpError(404, "Task not found.");
  return Response.json({ task });
});

export const DELETE = route(async (_request: NextRequest, ctx: RouteContext<"/api/tasks/[id]">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const rows = check(await db.from("tasks").delete().eq("id", id).eq("user_id", user.id).select("id"), "delete the task");
  if (!rows?.length) throw new HttpError(404, "Task not found.");
  return Response.json({ ok: true });
});
