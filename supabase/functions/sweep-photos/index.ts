// Daily clean-up of photos (finding DB2), run by pg_cron (migration 20261218000000_photo_sweep.sql).
// 1. Photos older than a day that were never cleared (scan never ran, or failed and wasn't retried).
// 2. Files left in the bucket after their account was deleted (tables cascade, storage doesn't).
// Uses the service role key Supabase gives every edge function; it never reaches the Next.js app.
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.headers.get("x-sweep-secret") !== Deno.env.get("SWEEP_SECRET")) return new Response("no", { status: 401 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: old, error } = await db.from("uploads").select("id, storage_path").neq("storage_path", "").lt("created_at", cutoff).limit(500);
  if (error) return new Response(error.message, { status: 500 });
  const { data: orphans, error: e2 } = await db.rpc("orphan_upload_paths");
  if (e2) return new Response(e2.message, { status: 500 });

  const paths = [...(old ?? []).map((u) => u.storage_path), ...((orphans ?? []) as { name: string }[]).map((o) => o.name)];
  let removed = 0;
  for (let i = 0; i < paths.length; i += 100) {
    const { data, error: e3 } = await db.storage.from("uploads").remove(paths.slice(i, i + 100));
    if (e3) return new Response(e3.message, { status: 500 });
    removed += data?.length ?? 0;
  }
  if (old?.length) await db.from("uploads").update({ storage_path: "" }).in("id", old.map((u) => u.id));
  return Response.json({ stale: old?.length ?? 0, orphans: orphans?.length ?? 0, removed });
});
