import "server-only";
import { createClient } from "@supabase/supabase-js";
import { dbUrl } from "@/lib/env";

/** Server-only admin client used strictly to generate auth links for custom Resend emails. Uses Supabase's sb_secret_ key. */
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secretKey) return null;
  return createClient(dbUrl(), secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
}
