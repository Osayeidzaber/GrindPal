import { z } from "zod";
import { clientIp, getProfile, hashed, HttpError, parseBody, rateLimit, route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

/**
 * "Sign in with Google" without the Supabase redirect, so Google's screen shows GrindPal, not the
 * database address. The page shows Google's own button (Google Identity Services) with a hashed nonce;
 * Google hands the page an ID token, the page posts it here with the raw nonce, and Supabase checks
 * the token's signature, audience (our Client ID) and nonce before creating the session.
 */
const Body = z.object({
  credential: z.string().min(20).max(5000),
  nonce: z.string().min(16).max(200),
});

export const POST = route(async (request: Request) => {
  const db = await createClient();
  await rateLimit(db, `google-ip:${hashed(clientIp(request))}`, 20, 900);
  const body = await parseBody(request, Body);

  const { data, error } = await db.auth.signInWithIdToken({ provider: "google", token: body.credential, nonce: body.nonce });
  if (error || !data.user) {
    console.error("[auth] google", error?.message);
    throw new HttpError(401, "Google sign-in didn't work. Please try again.");
  }
  const profile = await getProfile(db, data.user.id);
  // First login: the page sends them to /setup to pick a nickname and grade.
  return Response.json({ ok: true, profile, next: profile.onboarded ? "/dashboard" : "/setup" });
});
