import { z } from "zod";
import { check, parseBody, requireStudent, route } from "@/lib/api";

/**
 * Setup checklist (short first run, the rest later). Steps are detected from real data where possible;
 * `setup_progress` only keeps manual ticks, skips and "hide the checklist".
 */
const STEPS = [
  { key: "subjects", title: "Add your subjects", href: "/setup" },
  { key: "timetable", title: "Scan your timetable", href: "/setup" },
  { key: "syllabus", title: "Add a syllabus (chapters)", href: "/study" },
  { key: "exam", title: "Add your next exam", href: "/exams" },
  { key: "diary", title: "Snap today's diary", href: "/diary" },
  { key: "focus", title: "Do one focus session", href: "/focus" },
  { key: "cards", title: "Make your first flashcards", href: "/learn" },
] as const;
type Key = (typeof STEPS)[number]["key"];
const KEYS = STEPS.map((s) => s.key) as [Key, ...Key[]];

async function load(db: Awaited<ReturnType<typeof requireStudent>>["db"], userId: string) {
  const count = async (table: string) => (await db.from(table).select("id", { count: "exact", head: true }).eq("user_id", userId)).count ?? 0;
  const [subjects, timetable, syllabus, exam, diary, focus, cards, row] = await Promise.all([
    count("subjects"), count("timetable_slots"), count("syllabus_topics"), count("exams"), count("diary_entries"), count("focus_sessions"), count("flashcards"),
    db.from("setup_progress").select("done, skipped, dismissed_at").eq("user_id", userId).maybeSingle(),
  ]);
  const saved: { done: string[]; skipped: string[]; dismissed_at: string | null } = check(row, "load setup") ?? { done: [], skipped: [], dismissed_at: null };
  const auto: Record<Key, boolean> = { subjects: subjects > 0, timetable: timetable > 0, syllabus: syllabus > 0, exam: exam > 0, diary: diary > 0, focus: focus > 0, cards: cards > 0 };
  const steps = STEPS.map((s) => ({ ...s, done: auto[s.key] || saved.done.includes(s.key), skipped: saved.skipped.includes(s.key) }));
  const finished = steps.filter((s) => s.done).length;
  return { steps, finished, total: steps.length, next: steps.find((s) => !s.done && !s.skipped) ?? null, dismissed: !!saved.dismissed_at, saved };
}

/** GET /api/setup/progress → { steps[], finished, total, next, dismissed } */
export const GET = route(async () => {
  const { db, user } = await requireStudent();
  const { saved: _saved, ...out } = await load(db, user.id);
  void _saved;
  return Response.json(out);
});

const Patch = z.object({ done: z.enum(KEYS).optional(), skip: z.enum(KEYS).optional(), undo: z.enum(KEYS).optional(), dismissed: z.boolean().optional() }).strict();

/** PATCH /api/setup/progress { done?, skip?, undo?, dismissed? } */
export const PATCH = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Patch);
  const { saved } = await load(db, user.id);
  let done = saved.done.filter((k) => k !== body.undo);
  let skipped = saved.skipped.filter((k) => k !== body.undo);
  if (body.done) { done = [...new Set([...done, body.done])]; skipped = skipped.filter((k) => k !== body.done); }
  if (body.skip) skipped = [...new Set([...skipped, body.skip])];
  const dismissed_at = body.dismissed === undefined ? saved.dismissed_at : body.dismissed ? new Date().toISOString() : null;
  check(await db.from("setup_progress").upsert({ user_id: user.id, done, skipped, dismissed_at, updated_at: new Date().toISOString() }).select("user_id"), "save setup");
  const { saved: _s, ...out } = await load(db, user.id);
  void _s;
  return Response.json(out);
});
