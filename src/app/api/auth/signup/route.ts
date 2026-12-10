import { z } from "zod";
import { clientIp, hashed, HttpError, parseBody, rateLimit, route } from "@/lib/api";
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

  const { data, error } = await db.auth.signUp({
    email: body.email,
    password: body.password,
    options: {
      data: { nickname: body.nickname, grade: body.role === "student" ? (body.grade ?? null) : null, role: body.role },
      emailRedirectTo: `${siteUrl()}/auth/confirm?next=${body.role === "student" ? "/setup" : "/family"}`,
    },
  });
  if (error) {
    console.error("[auth] signup", error.message);
    if (/password/i.test(error.message)) throw new HttpError(400, "Please choose a stronger password.");
    throw new HttpError(400, "Could not create the account. Please check your details.");
  }
  // When email confirmation is on, there is no session yet. Same reply whether or not the email existed.
  return Response.json({ ok: true, needsEmailConfirmation: !data.session }, { status: 201 });
});
