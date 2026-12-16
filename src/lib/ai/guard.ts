import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { HttpError, sha256 } from "@/lib/api";
import { aiDailyLimit, aiMinGapSeconds } from "@/lib/env";
import type { DB } from "@/lib/supabase/server";

/** Tokens spent by the AI calls inside the current withAI run; openrouter.ts adds to it. */
export const tokenMeter = new AsyncLocalStorage<{ tokens: number }>();

const logEvent = async (db: DB, userId: string, feature: string, outcome: "cached" | "ok" | "failed", tokens = 0) => {
  const { error } = await db.from("ai_events").insert({ user_id: userId, feature: feature.slice(0, 40), outcome, tokens });
  if (error) console.error("[ai-events]", error);
};

/**
 * Every AI feature goes through here. It keeps OpenRouter usage as low as possible:
 *  1. Same feature + same input as before → return the saved answer, no AI call.
 *  2. Otherwise take one call from the user's daily allowance (and enforce a short gap between calls).
 *  3. Save the answer so the next identical request is free.
 */
export async function withAI<T>(
  db: DB,
  userId: string,
  feature: string,
  input: unknown,
  run: () => Promise<T>,
  opts: { cache?: boolean; personaKey?: string; save?: { feature: "coach" | "explain" | "teach" | "exam-plan"; title: string; subjectId?: string | null; examId?: string | null } } = {},
): Promise<{ result: T; cached: boolean }> {
  const useCache = opts.cache !== false;
  const pKey = opts.personaKey ? `p:${opts.personaKey}:` : "";
  const key = sha256(`${feature}:v1:${pKey}${typeof input === "string" ? input : JSON.stringify(input)}`);

  if (useCache) {
    const { data } = await db.from("ai_cache").select("result").eq("key", key).maybeSingle();
    if (data) {
      await logEvent(db, userId, feature, "cached");
      return { result: data.result as T, cached: true };
    }
  }

  const { data: verdict, error } = await db.rpc("consume_ai_call", {
    p_daily_limit: aiDailyLimit(),
    p_min_gap_seconds: aiMinGapSeconds(),
  });
  if (error) {
    console.error("[ai-quota]", error);
    throw new HttpError(503, "AI is unavailable right now.");
  }
  if (verdict === "daily_limit") throw new HttpError(429, "You've used today's AI allowance. It resets tomorrow.");
  if (verdict === "too_fast") throw new HttpError(429, "Slow down a little: wait a few seconds and try again.");
  if (verdict !== "ok") throw new HttpError(401, "Please log in.");

  let result: T;
  const meter = { tokens: 0 };
  try {
    result = await tokenMeter.run(meter, run);
  } catch (e) {
    await logEvent(db, userId, feature, "failed", meter.tokens);
    const { error: refundError } = await db.rpc("refund_ai_call");
    if (refundError) console.error("[ai-refund]", refundError);
    throw e;
  }
  await logEvent(db, userId, feature, "ok", meter.tokens);

  if (useCache) {
    const { error: saveError } = await db.from("ai_cache").upsert({ user_id: userId, key, result: result as object });
    if (saveError) console.error("[ai-cache]", saveError);
  }
  // Keep fresh answers on the account ("Saved by Pal") so other screens can reuse them with no new AI call.
  if (opts.save) {
    const s = opts.save;
    const { error: keepError } = await db.from("ai_saved").insert({ user_id: userId, feature: s.feature, title: s.title.slice(0, 200) || "Pal", subject_id: s.subjectId ?? null, exam_id: s.examId ?? null, result: result as object });
    if (keepError) console.error("[ai-saved]", keepError);
  }
  return { result, cached: false };
}
