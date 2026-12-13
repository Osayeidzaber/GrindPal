import { z } from "zod";
import { check, forbidDemo, getProfile, HttpError, isDemo, parseBody, requireUser, route } from "@/lib/api";
import { aiDailyLimit } from "@/lib/env";

/** Current user, profile, settings and today's AI allowance. */
export const GET = route(async () => {
  const { db, user } = await requireUser();
  const profile = await getProfile(db, user.id);
  // Avatar lives in its own query so the app keeps working before its migration is applied.
  const { data: av } = await db.from("profiles").select("avatar").eq("id", user.id).maybeSingle();
  profile.avatar = (av as { avatar?: string | null } | null)?.avatar ?? null;
  // Same for curriculum (migration 20261221000000).
  const { data: cu } = await db.from("profiles").select("curriculum").eq("id", user.id).maybeSingle();
  profile.curriculum = (cu as { curriculum?: string | null } | null)?.curriculum ?? null;
  const { data: lv } = await db.from("profiles").select("level").eq("id", user.id).maybeSingle();
  profile.level = (lv as { level?: string | null } | null)?.level ?? null;
  const { data: used } = await db.rpc("ai_calls_today");
  return Response.json({
    email: user.email,
    demo: isDemo(user),
    demoCopy: !!user.is_anonymous,
    profile,
    ai: { usedToday: Number(used ?? 0), dailyLimit: aiDailyLimit() },
  });
});

const time = z.string().regex(/^\d{1,2}:\d{2}$/);
const Body = z
  .object({
    nickname: z.string().trim().min(1).max(40),
    grade: z.number().int().min(1).max(13).nullable(),
    timezone: z.string().max(60).refine((tz) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "Unknown time zone"),
    study_start: time,
    large_text: z.boolean(),
    high_contrast: z.boolean(),
    reduce_motion: z.boolean(),
    theme: z.enum(["light", "dark", "system"]),
    companion: z.enum(["kai", "mochi", "volt", "sora"]),
    companion_name: z.string().trim().min(1).max(24).nullable(),
    vibe: z.enum(["formal", "fun", "brainrot"]),
    avatar: z.string().regex(/^[a-z]{3,12}:[a-z]{3,8}$/).nullable(),
    curriculum: z.enum(["cambridge", "edexcel", "ib", "national_bd", "other"]).nullable(),
    level: z.enum(["igcse", "o_level", "as_level", "a_level", "ssc", "hsc", "ib", "other"]).nullable(),
  })
  .partial()
  .strict();

/** Update profile + accessibility settings. */
export const PATCH = route(async (request: Request) => {
  const { db, user } = await requireUser();
  const body = await parseBody(request, Body);
  // Display preferences are fine in the demo; its name and picture are what every visitor sees.
  if ("nickname" in body || "avatar" in body || "companion_name" in body) forbidDemo(user, "renaming the account");
  check(await db.from("profiles").update(body).eq("id", user.id), "save settings");
  const profile = await getProfile(db, user.id);
  if ("avatar" in body) profile.avatar = body.avatar ?? null;
  if ("curriculum" in body) profile.curriculum = body.curriculum ?? null;
  if ("level" in body) profile.level = body.level ?? null;
  return Response.json({ profile });
});

const Confirm = z.object({ confirm: z.literal("DELETE") });

/** Settings → Delete my account. The student types DELETE; everything they own goes with it. */
export const DELETE = route(async (request: Request) => {
  const { db, user } = await requireUser();
  forbidDemo(user, "deleting the account");
  await parseBody(request, Confirm);
  const { error } = await db.rpc("delete_my_account");
  if (error) {
    console.error("[delete-account]", error);
    throw new HttpError(500, "Couldn't delete the account. Try again.");
  }
  await db.auth.signOut();
  return Response.json({ ok: true });
});
