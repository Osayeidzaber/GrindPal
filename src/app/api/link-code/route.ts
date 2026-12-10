import { HttpError, rateLimit, requireStudent, route } from "@/lib/api";

/** Student: make a one-time code (valid 24 h) that a parent or teacher enters to link to me. */
export const POST = route(async () => {
  const { db, user } = await requireStudent();
  await rateLimit(db, `link-code:${user.id}`, 10, 3600);
  const { data, error } = await db.rpc("create_link_code");
  if (error) {
    console.error("[link-code]", error.message);
    throw new HttpError(400, /limit/i.test(error.message) ? "You can link up to 10 adults. Remove one first." : "Couldn't make a code. Try again.");
  }
  const row = (data as { code: string; expires_at: string }[])[0];
  return Response.json({ code: row.code, expiresAt: row.expires_at }, { status: 201 });
});
