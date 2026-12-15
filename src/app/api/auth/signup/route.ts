import { after } from "next/server";
import { z } from "zod";
import { clientIp, hashed, HttpError, parseBody, rateLimit, route } from "@/lib/api";
import { emailConfigured, sendConfirmEmail, sendWelcomeEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";

const Body = z.object({
  email: z.email().max(200),
  password: z.string().min(8, "Password needs at least 8 characters").max(72),
  nickname: z.string().trim().min(1).max(40),
  grade: z.number().int().min(1).max(13).optional(),
  role: z.enum(["student", "parent", "teacher"]).default("student"),
});

export const POST = route(async (request: Request) => {
  const db = await createClient();
  await rateLimit(db, `signup:${hashed(clientIp(request))}`, 5, 3600);
  const body = await parseBody(request, Body);
  const next = body.role === "student" ? "/setup" : "/family";
  const userData = { nickname: body.nickname, grade: body.role === "student" ? (body.grade ?? null) : null, role: body.role };

  const admin = emailConfigured() ? createAdminClient() : null;
  if (admin) {
    const { data, error } = await admin.auth.admin.generateLink({
      type: "signup",
      email: body.email,
      password: body.password,
      options: { data: userData },
    });
    if (error) {
      console.error("[auth] signup admin", error.message);
      if (/password/i.test(error.message)) throw new HttpError(400, "Please choose a stronger password.");
      if (/already|registered|exists/i.test(error.message)) {
        // Signed up before but never confirmed (e.g. the first email failed, or "Resend email"): send a fresh
        // link, which confirms the address when opened. Confirmed accounts get nothing. Same answer either way.
        const { data: again } = await admin.auth.admin.generateLink({ type: "magiclink", email: body.email });
        const hash = again?.properties?.hashed_token;
        if (hash && again.user && !again.user.email_confirmed_at) {
          const link = `${siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(hash)}&type=email&next=${encodeURIComponent(again.user.user_metadata?.role === "student" ? "/setup" : "/family")}`;
          await sendConfirmEmail(body.email, again.user.user_metadata?.nickname ?? body.nickname, link);
        }
        return Response.json({ ok: true, needsEmailConfirmation: true }, { status: 201 });
      }
      throw new HttpError(400, "Could not create the account. Please check your details.");
    }
    const tokenHash = data.properties?.hashed_token;
    if (tokenHash) {
      const link = `${siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=signup&next=${encodeURIComponent(next)}`;
      const sent = await sendConfirmEmail(body.email, body.nickname, link);
      if (!sent) throw new HttpError(502, "Account created, but we couldn't send the confirmation email. Please try again.");
      return Response.json({ ok: true, needsEmailConfirmation: true }, { status: 201 });
    }
  }

  const { data, error } = await db.auth.signUp({
    email: body.email,
    password: body.password,
    options: {
      data: userData,
      emailRedirectTo: `${siteUrl()}/auth/confirm?next=${next}`,
    },
  });
  if (error) {
    console.error("[auth] signup", error.message);
    if (/password/i.test(error.message)) throw new HttpError(400, "Please choose a stronger password.");
    throw new HttpError(400, "Could not create the account. Please check your details.");
  }
  if (data.session && emailConfigured()) after(() => sendWelcomeEmail(body.email, body.nickname)); // void would be cut off once the response is sent
  return Response.json({ ok: true, needsEmailConfirmation: !data.session }, { status: 201 });
});
