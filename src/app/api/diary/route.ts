import { loadPersona, personalise } from "@/lib/persona";
import { z } from "zod";
import { check, parseBody, requireStudent, route, sha256 } from "@/lib/api";
import { withAI } from "@/lib/ai/guard";
import { loadUpload, discardPhoto } from "@/lib/uploads";
import { AI_DISCLAIMER, generateJson, type ChatMessage } from "@/lib/ai/openrouter";
import { diaryExtraction, type DiaryExtraction } from "@/lib/ai/schemas";
import { addDays, dayIndex, dayName, isoDateInTz, nextClass, nextWeekday, type Slot } from "@/lib/schedule";
import { questXp } from "@/lib/game/levels";
import { impossibleDate, normalise, parseDiary, tooThin } from "@/lib/ai/precheck";
import { HttpError } from "@/lib/api";

export const maxDuration = 60;

/** Pages read in ONE AI call. The client sends more in batches of this size. */
const MAX_PAGES = 6;

const Body = z
  .object({
    content: z.string().max(5000).default(""),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    uploadId: z.uuid().optional(), // a photo of the diary page, already in Storage
    uploadIds: z.array(z.uuid()).max(MAX_PAGES).optional(), // several pages at once (a week, or a two-page spread)
  })
  .refine((b) => b.content.trim() || b.uploadId || b.uploadIds?.length, "Write something or attach a photo.");

type Item = DiaryExtraction["items"][number];

function systemPrompt(today: string, subjects: string[]) {
  return `You turn a school student's diary notes into a list of tasks.
The input may be typed text, photos of a paper school diary, or screenshots of a class group chat (WhatsApp, Messenger, Google Classroom).
In chat screenshots, read only messages that set work or tests (from teachers or classmates passing on what was set); ignore jokes, stickers and chatter, and use the message date shown for "tomorrow"/"next class".
Today is ${today} (${dayName(today)}). The student's subjects: ${subjects.join(", ") || "unknown"}.

Return JSON: {"items":[{"title":"Forces worksheet Q1-10","subject":"Physics","type":"homework","due":{"kind":"next_class"},"est_minutes":40,"already_done":false,"topics":["Forces"]}],"not_understood":[]}

Rules:
- One item per piece of work, test or project. Write a clear, short title.
- "subject" must be one of the student's subjects (match short forms: phy → Physics), or null.
- "type": homework | test | project | revision | other. A test or exam the teacher announced is "test".
- "due" says WHEN, as written: {"kind":"next_class"} for "next class"/"next lesson" or when no date is given for homework;
  {"kind":"weekday","day":"Fri"} for a named day; {"kind":"in_days","days":2} for "in 2 days"/"tomorrow" (1);
  {"kind":"date","date":"YYYY-MM-DD"} for an exact date; {"kind":"none"} if there is truly no deadline.
- "next week" + a day name means that day of NEXT week: use {"kind":"date"} with the exact date.
- "already_done": true if the note says it is finished.
- "est_minutes": a realistic estimate for a student this age.
- Ignore anything that is not school work. Do not invent work that is not in the notes.
- Put any line you could not understand or read in "not_understood" (quote it briefly).
Reply with JSON only.`;
}

/** Diary text/photo → AI finds the work → exact dates computed from the timetable → DRAFT tasks to confirm. */
export const POST = route(async (request: Request) => {
  const { db: supabase, user, profile } = await requireStudent();
  const persona = await loadPersona(supabase, profile);
  const body = await parseBody(request, Body);
  const today = body.date ?? isoDateInTz(new Date(), profile.timezone);

  const [subjects, slots] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("user_id", user.id).order("position"),
    supabase.from("timetable_slots").select("subject_id, day_of_week, start_time").eq("user_id", user.id),
  ]);
  const subjectList = check(subjects, "load subjects") ?? [];
  const slotList = (check(slots, "load timetable") ?? []) as Slot[];

  // Optional diary photo
  const userContent: ChatMessage["content"] = [{ type: "text", text: body.content.trim() || "(see photo)" }];
  const ids = [...new Set([...(body.uploadIds ?? []), ...(body.uploadId ? [body.uploadId] : [])])].slice(0, MAX_PAGES);
  const photos = await Promise.all(ids.map((id) => loadUpload(supabase, id, "diary")));
  for (const p of photos) userContent.push({ type: "image_url", image_url: { url: p.dataUrl } });
  if (photos.length > 1) userContent.unshift({ type: "text", text: `${photos.length} diary pages follow, in order. Read every page.` });
  const photo = photos[0] ?? null;

  // Logic first: typed lines we can read ourselves ("Physics: worksheet by Fri") never reach the AI.
  const subjectNames = subjectList.map((s) => s.name);
  if (!photo && tooThin(body.content)) throw new HttpError(400, "That's too short to read. Write what was set, e.g. \"Maths: ex 4B by Fri\".");
  const bad = photo ? null : impossibleDate(body.content);
  if (bad) throw new HttpError(400, `"${bad}" isn't a real date. Fix it and read again.`);
  const local = photo ? null : parseDiary(body.content, subjectNames);
  // Same diary (ignoring spacing and case) for the same day → the saved answer, never a second AI call.
  const { result: data, cached } = local
    ? { result: local, cached: true }
    : await withAI(
        supabase,
        user.id,
        "diary",
        { content: normalise(body.content), photo: photos.length ? photos.map((p) => sha256(p.bytes)).join(",") : null, today, subjects: subjectNames },
        () =>
          generateJson({
            schema: diaryExtraction,
            vision: Boolean(photo),
            maxTokens: 2000,
            messages: personalise([
              { role: "system", content: systemPrompt(today, subjectNames) },
              { role: "user", content: userContent },
            ], persona.brief),
          }),
      );
  await Promise.all(photos.map((p) => discardPhoto(supabase, p.upload.id, p.upload.storage_path)));

  const subjectId = (name: string | null) =>
    name ? subjectList.find((s) => s.name.toLowerCase() === name.toLowerCase())?.id ?? null : null;

  // Deterministic date resolution + a human-readable reason for every item.
  const resolve = (item: Item, sid: string | null): { due: string | null; reason: string } => {
    const d = item.due;
    if (d.kind === "date") return { due: d.date, reason: `Due ${dayName(d.date)} ${d.date} as written.` };
    if (d.kind === "in_days") {
      const due = addDays(today, d.days);
      return { due, reason: `Due in ${d.days} ${(d.days) === 1 ? "day" : "days"}: ${dayName(due)} ${due}.` };
    }
    if (d.kind === "weekday") {
      const idx = dayIndex(d.day);
      if (idx !== null) {
        const due = nextWeekday(idx, today);
        return { due, reason: `Due ${dayName(due)} ${due}.` };
      }
    }
    if (d.kind === "none" && item.type !== "homework") return { due: null, reason: "No deadline given." };
    // next_class, or homework without a date → next class of that subject
    const next = sid ? nextClass(sid, slotList, today) : null;
    if (next) return { due: next.date, reason: `Your next ${item.subject} class is ${dayName(next.date)} ${next.start}, so it's due then.` };
    const due = addDays(today, 1);
    return { due, reason: "No class found in your timetable, so set for tomorrow. Change it if needed." };
  };

  const tasks: Record<string, unknown>[] = [];
  const exams: Record<string, unknown>[] = [];
  for (const item of data.items) {
    const sid = subjectId(item.subject);
    const { due, reason } = resolve(item, sid);
    if (item.type === "test") {
      exams.push({ title: item.title, subject_id: sid, subject: item.subject, exam_date: due ?? addDays(today, 7), topics: item.topics ?? [], reason });
      continue;
    }
    // Plan it for the night before it's due (or tonight if that's already passed).
    // Old diary pages still work: anything planned in the past is planned for the real today instead.
    const realToday = isoDateInTz(new Date(), profile.timezone);
    const plannedRaw = due ? (addDays(due, -1) < today ? today : addDays(due, -1)) : today;
    const planned = plannedRaw < realToday ? realToday : plannedRaw;
    tasks.push({
      title: item.title,
      subject_id: sid,
      subject: item.subject,
      type: item.type,
      due_date: due,
      planned_for: planned,
      est_minutes: item.est_minutes ?? 30,
      status: item.already_done ? "done" : "todo",
      source: "ai",
      reason: item.already_done ? "Marked done: your note says it's finished." : due && due < isoDateInTz(new Date(), profile.timezone) ? `${reason} That's already passed, so it's on tonight's list as overdue.` : reason,
      xp: questXp(item.est_minutes ?? 30), // preview; the database pays it on completion
    });
  }

  const entry = check(
    await supabase
      .from("diary_entries")
      .insert({ user_id: user.id, entry_date: today, content: body.content, upload_id: ids[0] ?? null, ai_result: { items: data.items, not_understood: data.not_understood } })
      .select("id")
      .single(),
    "save the diary",
  );

  return Response.json({
    diaryEntryId: entry!.id,
    date: today,
    tasks,
    exams,
    report: {
      found: tasks.length + exams.length,
      notUnderstood: data.not_understood,
      summary: data.not_understood.length
        ? `Found ${tasks.length + exams.length} ${(tasks.length + exams.length) === 1 ? "item" : "items"}. ${data.not_understood.length} ${(data.not_understood.length) === 1 ? "line wasn't" : "lines weren't"} clear: check them below.`
        : `Found ${tasks.length + exams.length} ${(tasks.length + exams.length) === 1 ? "item" : "items"}.`,
    },
    cached,
    ai: !local,
    disclaimer: local ? "Read by GrindPal's own rules, no AI used. Check the dates." : AI_DISCLAIMER,
  });
});
