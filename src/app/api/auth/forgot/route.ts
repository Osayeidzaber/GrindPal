import { z } from "zod";
import { clientIp, hashed, parseBody, rateLimit, route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";

const Body = z.object({ email: z.email().max(200) });

/** Sends a reset link. Always replies the same, so it can't be used to find out who has an account. */
export const POST = route(async (request: Request) => {
  const db = await createClient();
  await rateLimit(db, `forgot:${hashed(clientIp(request))}`, 5, 3600);
  const { email } = await parseBody(request, Body);
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/confirm?next=/reset-password` });
  if (error) console.error("[auth] forgot", error.message);
  return Response.json({ ok: true, message: "If that email has an account, a reset link is on its way." });
});
