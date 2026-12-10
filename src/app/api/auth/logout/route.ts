import { route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

export const POST = route(async () => {
  const db = await createClient();
  await db.auth.signOut();
  return Response.json({ ok: true });
});
