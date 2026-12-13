import { z } from "zod";
import { clientIp, getProfile, hashed, HttpError, parseBody, rateLimit, route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

const Body = z.object({ tz: z.string().max(60).optional() });

/**
 * "Try the demo". Each visitor gets their OWN temporary account (Supabase anonymous sign-in) filled with fresh
 * sample data by start_demo(), so nothing one visitor adds, ticks or changes reaches the next. Copies are deleted
 * after a day (cleanup_demo_copies, pg_cron). The browser's time zone is used so dates match the visitor's clock.
 * If anonymous sign-ins are off, it falls back to the shared sample student (DEMO_EMAIL / DEMO_PASSWORD).
 */
export const POST = route(async (request: Request) => {
  const { tz } = await parseBody(request, Body);
  const db = await createClient();
  await rateLimit(db, `demo-ip:${hashed(clientIp(request))}`, 12, 3600);

  let userId: string | null = null;
  const anon = await db.auth.signInAnonymously({ options: { data: { role: "student", nickname: "Demo" } } });
  if (!anon.error && anon.data.user) {
    const filled = await db.rpc("start_demo", { p_tz: tz ?? "UTC" });
    if (filled.error) {
      console.error("[demo] fill", filled.error.message);
      await db.auth.signOut({ scope: "local" });
    } else userId = anon.data.user.id;
  } else console.error("[demo] anonymous sign-in", anon.error?.message);

  if (!userId) {
    const email = process.env.DEMO_EMAIL;
    const password = process.env.DEMO_PASSWORD;
    if (!email || !password) throw new HttpError(503, "The demo is unavailable right now. Try again in a minute.");
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error || !data.user) throw new HttpError(503, "The demo is unavailable right now. Try again in a minute.");
    userId = data.user.id;
  }

  const profile = await getProfile(db, userId);
  // Marks this browser's session as a demo (no maxAge, so it ends when the browser closes). The proxy signs the
  // demo out when it's missing, or when the visitor goes to the start page, log in or sign up.
  const res = Response.json({ ok: true, onboarded: profile.onboarded });
  res.headers.append("Set-Cookie", `gp_demo=1; Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  return res;
});
