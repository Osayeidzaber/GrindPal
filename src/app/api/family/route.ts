import { z } from "zod";
import { check, HttpError, parseBody, rateLimit, requireGuardian, route } from "@/lib/api";

/** Parent/teacher: my linked students with this week's headline numbers. */
export const GET = route(async () => {
  const { db, profile } = await requireGuardian();
  const students = check(await db.rpc("my_students"), "load your students") ?? [];
  return Response.json({ me: { nickname: profile.nickname, role: profile.role }, students });
});

const Body = z.object({ code: z.string().trim().min(8).max(12).regex(/^[A-Za-z0-9 ]+$/, "Codes are letters and numbers") });

/** Parent/teacher: link to a student with the code they made. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireGuardian();
  await rateLimit(db, `redeem:${user.id}`, 10, 3600); // stops code guessing
  const { code } = await parseBody(request, Body);
  const { data, error } = await db.rpc("redeem_link_code", { p_code: code });
  if (error) {
    const msg = /limit/i.test(error.message) ? "You've reached the limit of linked students." : "That code is wrong or has expired. Ask the student for a new one.";
    throw new HttpError(400, msg);
  }
  return Response.json({ nickname: data }, { status: 201 });
});
