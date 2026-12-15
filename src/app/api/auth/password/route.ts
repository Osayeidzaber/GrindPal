import { z } from "zod";
import { forbidDemo, HttpError, parseBody, requireUser, route } from "@/lib/api";
import { emailConfigured, sendPasswordChangedEmail } from "@/lib/email";

const Body = z.object({ password: z.string().min(8, "Password needs at least 8 characters").max(72) });

export const POST = route(async (request: Request) => {
  const { db, user } = await requireUser();
  forbidDemo(user, "changing the password");
  const { password } = await parseBody(request, Body);
  const { error } = await db.auth.updateUser({ password });
  if (error) throw new HttpError(400, error.message.includes("different") ? "Pick a password you haven't used here before." : "Couldn't change the password.");
  if (user.email && emailConfigured()) void sendPasswordChangedEmail(user.email);
  return Response.json({ ok: true });
});
