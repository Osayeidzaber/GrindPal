import type { NextRequest } from "next/server";
import { HttpError, requireStudent, route } from "@/lib/api";
import { shapeGuardianView, type RawGuardianView } from "@/lib/guardian-view";

/** Student: what a linked parent would see for you (my_parent_preview), for "View as parent". Read-only. */
export const GET = route(async (request: NextRequest) => {
  const { db } = await requireStudent();
  const d = Number(request.nextUrl.searchParams.get("days") ?? 14);
  const days = Number.isInteger(d) && d >= 7 && d <= 60 ? d : 14;
  const { data, error } = await db.rpc("my_parent_preview", { p_days: days });
  if (error) console.error("[parent-preview]", error.message);
  if (!data) throw new HttpError(404, "The parent preview isn't available yet. Try again in a minute.");
  return Response.json(shapeGuardianView(data as RawGuardianView));
});
