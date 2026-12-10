import { z } from "zod";
import { HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { loadGame } from "@/lib/game/state";
import { claimSig } from "@/lib/game/claim";

const Body = z.object({ examId: z.uuid() });

/** Claim the reward for a defeated exam boss (verified on the server). */
export const POST = route(async (request: Request) => {
  const { db, profile } = await requireStudent();
  const { examId } = await parseBody(request, Body);
  const game = await loadGame(db, profile);
  const boss = game.bosses.find((b) => b.examId === examId);
  if (!boss) throw new HttpError(404, "Boss not found.");
  if (!boss.defeated) throw new HttpError(400, `${boss.name} still has ${boss.hp} HP.`);
  if (boss.rewardClaimed) throw new HttpError(409, "Already claimed.");
  const { data, error } = await db.rpc("claim_reward", { p_source: "boss", p_ref: examId, p_xp: 250, p_coins: 50, p_label: `Defeated ${boss.name}`, p_sig: claimSig(profile.id, "boss", examId, 250, 50) });
  if (error) {
    if (/claim limit/i.test(error.message)) throw new HttpError(429, "Claim limit reached for today.");
    console.error("[claim]", error);
    throw new HttpError(500, "Couldn't claim that right now. Try again.");
  }
  return Response.json({ claimed: Boolean(data), xp: 250, coins: 50 });
});
