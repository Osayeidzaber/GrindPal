import { z } from "zod";
import { forbidDemo, HttpError, parseBody, requireUser, route } from "@/lib/api";

const Body = z.object({ password: z.string().min(8, "Password needs at least 8 characters").max(72) });

/** Set a new password (the user is signed in after opening the reset link). */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireUser();
  forbidDemo(user, "changing the password");
  const { password } = await parseBody(request, Body);
  const { error } = await db.auth.updateUser({ password });
  if (error) throw new HttpError(400, "Could not change the password. Try a different one.");
  return Response.json({ ok: true });
});
