import type { NextRequest } from "next/server";
import { HttpError, idParam, requireGuardian, route } from "@/lib/api";
import { shapeGuardianView, type RawGuardianView } from "@/lib/guardian-view";

type Ctx = RouteContext<"/api/family/[id]">;

/** Parent/teacher: read-only progress for one linked student. 404 unless this adult is linked to them. */
export const GET = route(async (request: NextRequest, ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  const { db } = await requireGuardian();
  const d = Number(request.nextUrl.searchParams.get("days") ?? 14);
  const days = Number.isInteger(d) && d >= 7 && d <= 60 ? d : 14;
  const { data, error } = await db.rpc("guardian_student_view", { p_student: id, p_days: days });
  if (error) console.error("[family] view", error.message);
  if (!data) throw new HttpError(404, "Student not found, or you're not linked to them.");
  return Response.json(shapeGuardianView(data as RawGuardianView));
});
