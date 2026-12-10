import { requireStudent, route } from "@/lib/api";
import { loadGame } from "@/lib/game/state";

/** How much the student studied per subject (today / week / total), mastery, share of time, and what to study next. */
export const GET = route(async () => {
  const { db, profile } = await requireStudent();
  const game = await loadGame(db, profile);
  return Response.json({ subjects: game.study, nextUp: game.nextUp, weekly: game.weekly });
});
