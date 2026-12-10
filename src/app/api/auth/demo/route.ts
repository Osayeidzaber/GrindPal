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
  return Response.json({ ok: true, onboarded: profile.onboarded });
});
