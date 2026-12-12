import { clientIp, getProfile, hashed, HttpError, rateLimit, route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

// "Try the demo": signs into the shared sample student (supabase/seed/demo.sql), so judges never type a
// password or upload a photo. Credentials stay server-side; the route is off unless both env vars are set.
export const POST = route(async (request: Request) => {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) throw new HttpError(404, "The demo isn't switched on here.");
  const db = await createClient();
  await rateLimit(db, `demo-ip:${hashed(clientIp(request))}`, 20, 900);
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new HttpError(503, "The demo is unavailable right now. Try again in a minute.");
  const profile = await getProfile(db, data.user.id);
  // Marks this browser's session as a demo (no maxAge, so it ends when the browser closes). The proxy signs the
  // demo out when it's missing, or when the visitor goes to the start page, log in or sign up.
  const res = Response.json({ ok: true, onboarded: profile.onboarded });
  res.headers.append("Set-Cookie", `gp_demo=1; Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  return res;
});
