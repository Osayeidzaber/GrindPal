import { z } from "zod";
import { clientIp, getProfile, hashed, HttpError, parseBody, rateLimit, route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

const Body = z.object({ email: z.email().max(200), password: z.string().min(1).max(72) });

export const POST = route(async (request: Request) => {
  const db = await createClient();
  await rateLimit(db, `login-ip:${hashed(clientIp(request))}`, 20, 900);
  const body = await parseBody(request, Body);
  await rateLimit(db, `login-email:${hashed(body.email)}`, 8, 900);

  const { data, error } = await db.auth.signInWithPassword({ email: body.email, password: body.password });
  // One uniform failure: "email_not_confirmed" would let outsiders test which addresses have accounts.
  if (error || !data.user) throw new HttpError(401, "Email or password is wrong. If the address is new, check your inbox for a confirmation link.");
  const profile = await getProfile(db, data.user.id);
  return Response.json({ ok: true, profile });
});
