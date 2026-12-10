import { requireStudent, route } from "@/lib/api";
import { loadGame } from "@/lib/game/state";

/**
 * Everything the game UI needs in one call: level/XP/coins/streak, companion line, per-subject study time
 * and mastery, "what to study next", today's missions, exam bosses, achievements, recent XP, weekly recap.
 * Pure rules, no AI calls.
 */
export const GET = route(async () => {
  const { db, profile } = await requireStudent();
  return Response.json(await loadGame(db, profile));
});

/** Same snapshot, but first applies the student's own pending effects: spends a streak freeze for a missed
 *  day and pays out newly earned achievements. Idempotent: both RPCs refuse a second spend/claim. */
export const POST = route(async () => {
  const { db, profile } = await requireStudent();
  return Response.json(await loadGame(db, profile, { write: true }));
});
