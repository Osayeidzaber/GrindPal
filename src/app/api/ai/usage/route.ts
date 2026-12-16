import { check, requireStudent, route } from "@/lib/api";

/** This account's AI use over the last 30 days, per feature: calls, cache hits, failures and tokens. */
export const GET = route(async () => {
  const { db, user } = await requireStudent();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const rows = check(await db.from("ai_events").select("feature, outcome, tokens").eq("user_id", user.id).gte("created_at", since).limit(5000), "load AI usage") ?? [];
  const by = new Map<string, { feature: string; calls: number; cached: number; failed: number; tokens: number }>();
  for (const r of rows) {
    const f = by.get(r.feature) ?? { feature: r.feature, calls: 0, cached: 0, failed: 0, tokens: 0 };
    if (r.outcome === "cached") f.cached++;
    else f.calls++;
    if (r.outcome === "failed") f.failed++;
    f.tokens += r.tokens;
    by.set(r.feature, f);
  }
  const features = [...by.values()].sort((a, b) => b.tokens - a.tokens);
  const total = features.reduce((t, f) => ({ calls: t.calls + f.calls, cached: t.cached + f.cached, failed: t.failed + f.failed, tokens: t.tokens + f.tokens }), { calls: 0, cached: 0, failed: 0, tokens: 0 });
  return Response.json({ days: 30, total, features });
});
