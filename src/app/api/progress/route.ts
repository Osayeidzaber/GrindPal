import type { NextRequest } from "next/server";
import { requireStudent, route } from "@/lib/api";
import { progressStats } from "@/lib/stats";

/** My Progress: daily study minutes + tasks done (chart data), quiz score trend, per-subject time, streak. ?days=7..60 */
export const GET = route(async (request: NextRequest) => {
  const { db, user, profile } = await requireStudent();
  const d = Number(request.nextUrl.searchParams.get("days") ?? 14);
  const days = Number.isInteger(d) && d >= 7 && d <= 60 ? d : 14;
  return Response.json(await progressStats(db, user.id, profile.timezone, days));
});
