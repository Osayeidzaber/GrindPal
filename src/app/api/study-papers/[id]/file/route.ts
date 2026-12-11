import type { NextRequest } from "next/server";
import { check, HttpError, idParam, requireStudent, route } from "@/lib/api";

/** Open a stored paper file: a short-lived private link, never a public URL. */
export const GET = route(async (_request: NextRequest, ctx: RouteContext<"/api/study-papers/[id]/file">) => {
  const id = idParam((await ctx.params).id);
  const { db, user } = await requireStudent();
  const doc = check(await db.from("study_papers").select("storage_path, url").eq("id", id).eq("user_id", user.id).maybeSingle(), "load the paper");
  if (!doc) throw new HttpError(404, "Paper not found.");
  const d = doc as { storage_path: string | null; url: string | null };
  if (!d.storage_path) {
    if (d.url) return new Response(null, { status: 302, headers: { Location: d.url } });
    throw new HttpError(404, "This paper has no file.");
  }
  const signed = await db.storage.from("papers").createSignedUrl(d.storage_path, 300);
  if (signed.error || !signed.data) throw new HttpError(404, "File not found.");
  return new Response(null, { status: 302, headers: { Location: signed.data.signedUrl } });
});
