import { route } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

export const POST = route(async () => {
  const db = await createClient();
  // "local": end this browser's session only. The default ("global") revokes every session of the account,
  // which logged out everyone sharing the demo, and your other devices.
  await db.auth.signOut({ scope: "local" });
  return Response.json({ ok: true });
});
