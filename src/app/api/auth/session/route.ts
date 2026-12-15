import { route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

export const GET = route(async (request: Request) => {
  const db = await createClient();
  const force = new URL(request.url).searchParams.get("refresh") === "1";
  const { data } = await db.auth.getClaims();
  const exp = (data?.claims as { exp?: number } | undefined)?.exp;
  const soon = typeof exp === "number" && exp - Math.floor(Date.now() / 1000) < 900;
  if (force || soon || !data?.claims) {
    const refreshed = await db.auth.refreshSession();
    if (refreshed.data.session) {
      return Response.json({ signedIn: true }, { headers: { "cache-control": "no-store" } });
    }
  }
  return Response.json({ signedIn: Boolean(data?.claims) }, { headers: { "cache-control": "no-store" } });
});
