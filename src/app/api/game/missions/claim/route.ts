import { z } from "zod";
import { HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { loadGame } from "@/lib/game/state";
import { claimSig } from "@/lib/game/claim";

const Body = z.object({ key: z.string().min(1).max(20) });

/** Claim a finished daily mission. The server re-checks it's really done before paying out. */
export const POST = route(async (request: Request) => {
  const { db, profile } = await requireStudent();
  const { key } = await parseBody(request, Body);
  const game = await loadGame(db, profile);
  const mission = game.missions.find((m) => m.key === key);
  if (!mission) throw new HttpError(404, "That mission isn't on today's board.");
  if (!mission.complete) throw new HttpError(400, "Not finished yet.");
  if (mission.claimed) throw new HttpError(409, "Already claimed.");

  const { data, error } = await db.rpc("claim_reward", {
    p_source: "mission",
    p_ref: mission.ref,
    p_xp: mission.xp,
    p_coins: mission.coins,
    p_label: `Mission: ${mission.title}`,
    p_sig: claimSig(profile.id, "mission", mission.ref, mission.xp, mission.coins),
  });
  if (error) {
    if (/claim limit/i.test(error.message)) throw new HttpError(429, "Claim limit reached for today.");
    console.error("[claim]", error);
    throw new HttpError(500, "Couldn't claim that right now. Try again.");
  }
  return Response.json({ claimed: Boolean(data), xp: mission.xp, coins: mission.coins });
});
