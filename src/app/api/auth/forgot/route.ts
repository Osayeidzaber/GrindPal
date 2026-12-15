import { z } from "zod";
import { clientIp, hashed, parseBody, rateLimit, route } from "@/lib/api";
import { emailConfigured, sendResetEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";

const Body = z.object({ email: z.email().max(200) });

export const POST = route(async (request: Request) => {
  const db = await createClient();
  await rateLimit(db, `forgot:${hashed(clientIp(request))}`, 5, 3600);
  const { email } = await parseBody(request, Body);

  const admin = emailConfigured() ? createAdminClient() : null;
  if (admin) {
    const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
    if (error) console.error("[auth] forgot admin", error.message);
    const tokenHash = data?.properties?.hashed_token;
    if (tokenHash) {
      const link = `${siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=recovery&next=${encodeURIComponent("/reset-password")}`;
      await sendResetEmail(email, link);
    }
    return Response.json({ ok: true, message: "If that email has an account, a reset link is on its way." });
  }

  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/confirm?next=/reset-password` });
  if (error) console.error("[auth] forgot", error.message);
  return Response.json({ ok: true, message: "If that email has an account, a reset link is on its way." });
});
