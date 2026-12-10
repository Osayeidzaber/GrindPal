import "server-only";
import { createHmac } from "node:crypto";
import { required } from "@/lib/env";

/** Signature the database checks in claim_reward (migration 20261217000000_signed_claims.sql). */
export function claimSig(userId: string, source: string, ref: string, xp: number, coins: number) {
  return createHmac("sha256", required("CLAIM_SECRET")).update(`${userId}|${source}|${ref}|${xp}|${coins}`).digest("hex");
}
