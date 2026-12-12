import { route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

/**
 * Keep-alive: one small request that lets the proxy refresh the session on its own, before a burst of page
 * requests would all try to refresh it at once (see client.ts `keepSession`). Returns whether you're signed in.
 */
export const GET = route(async () => {
  const db = await createClient();
  const { data } = await db.auth.getClaims();
  return Response.json({ signedIn: Boolean(data?.claims) }, { headers: { "cache-control": "no-store" } });
});
