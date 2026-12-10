import { z } from "zod";
import { check, getProfile, parseBody, requireUser, route } from "@/lib/api";
import { aiDailyLimit } from "@/lib/env";

/** Current user, profile, settings and today's AI allowance. */
export const GET = route(async () => {
  const { db, user } = await requireUser();
  const profile = await getProfile(db, user.id);
  const { data: used } = await db.rpc("ai_calls_today");
  return Response.json({
    email: user.email,
    demo: !!process.env.DEMO_EMAIL && user.email === process.env.DEMO_EMAIL,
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
  })
  .partial()
  .strict();

/** Update profile + accessibility settings. */
export const PATCH = route(async (request: Request) => {
  const { db, user } = await requireUser();
  const body = await parseBody(request, Body);
  check(await db.from("profiles").update(body).eq("id", user.id), "save settings");
  return Response.json({ profile: await getProfile(db, user.id) });
});
