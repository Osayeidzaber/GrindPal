import { z } from "zod";
import { check, HttpError, parseBody, requireStudent, route } from "@/lib/api";
import { dayIndex } from "@/lib/schedule";
import { hhmm, validTz } from "@/lib/validators";

const PALETTE = ["#5003C0", "#8E1EA2", "#D552A3", "#0F8A6E", "#B45309", "#2563EB", "#DB2777", "#0891B2"];

const Body = z.object({
  /** replace = wipe existing timetable/topics first (re-scan); merge = add to them */
  mode: z.enum(["replace", "merge"]).default("replace"),
  subjects: z.array(z.object({ name: z.string().trim().min(1).max(60), color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional() })).max(30).default([]),
  timetable: z
    .array(
      z.object({
        subject: z.string().trim().min(1).max(60),
        day: z.union([z.number().int(), z.string()]),
        start: z.string().regex(/^\d{1,2}:\d{2}$/),
        end: z.string().regex(/^\d{1,2}:\d{2}$/).nullable().optional(),
        room: z.string().max(40).nullable().optional(),
      }),
    )
    .max(100)
    .default([]),
  syllabus: z.array(z.object({ subject: z.string().trim().min(1).max(60), topics: z.array(z.string().trim().min(1).max(200)).max(80) })).max(30).default([]),
  profile: z
    .object({
      nickname: z.string().trim().min(1).max(40).optional(),
      grade: z.number().int().min(1).max(13).optional(),
      timezone: z.string().max(60).refine(validTz, "Unknown time zone").optional(),
      study_start: hhmm.optional(),
    })
    .optional(),
});

const key = (s: string) => s.trim().toLowerCase();

/** Save the CONFIRMED results of setup (after the student checked the AI draft). */
export const POST = route(async (request: Request) => {
  const { db: supabase, user } = await requireStudent();
  const body = await parseBody(request, Body);

  // 1. Subjects: everything mentioned anywhere, de-duplicated by name.
  const existing = check(await supabase.from("subjects").select("id, name"), "load subjects") ?? [];
  const byName = new Map(existing.map((s) => [key(s.name), s.id as string]));
  const wanted = new Map<string, { name: string; color?: string }>();
  for (const s of body.subjects) wanted.set(key(s.name), s);
  for (const c of body.timetable) if (!wanted.has(key(c.subject))) wanted.set(key(c.subject), { name: c.subject });
  for (const s of body.syllabus) if (!wanted.has(key(s.subject))) wanted.set(key(s.subject), { name: s.subject });

  const toInsert = [...wanted.entries()]
    .filter(([k]) => !byName.has(k))
    .map(([, s], i) => ({ user_id: user.id, name: s.name, color: s.color ?? PALETTE[(existing.length + i) % PALETTE.length], position: existing.length + i }));
  if (toInsert.length) {
    const inserted = check(await supabase.from("subjects").insert(toInsert).select("id, name"), "save subjects") ?? [];
    inserted.forEach((s) => byName.set(key(s.name), s.id));
  }

  // 2. Timetable
  const slots = body.timetable.map((c) => {
    const day = dayIndex(c.day);
    if (day === null) throw new HttpError(400, `Unknown day "${c.day}" for ${c.subject}.`);
    return { user_id: user.id, subject_id: byName.get(key(c.subject))!, day_of_week: day, start_time: c.start, end_time: c.end ?? null, room: c.room ?? null };
  });
  if (body.mode === "replace" && slots.length) check(await supabase.from("timetable_slots").delete().eq("user_id", user.id), "clear timetable");
  if (slots.length) check(await supabase.from("timetable_slots").insert(slots), "save timetable");

  // 3. Syllabus topics
  const topics = body.syllabus.flatMap((s) =>
    s.topics.map((title, position) => ({ user_id: user.id, subject_id: byName.get(key(s.subject))!, title, position })),
  );
  if (body.mode === "replace" && topics.length) {
    const subjectIds = [...new Set(topics.map((t) => t.subject_id))];
    check(await supabase.from("syllabus_topics").delete().in("subject_id", subjectIds), "clear topics");
  }
  if (topics.length) check(await supabase.from("syllabus_topics").insert(topics), "save topics");

  // 4. Profile
  check(await supabase.from("profiles").update({ ...body.profile, onboarded: true }).eq("id", user.id), "update profile");

  return Response.json({ ok: true, subjects: byName.size, classes: slots.length, topics: topics.length });
});
