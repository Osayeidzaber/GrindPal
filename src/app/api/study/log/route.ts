import { z } from "zod";
import { assertOwned, check, parseBody, rateLimit, requireStudent, route } from "@/lib/api";
import { addDays, isoDateInTz } from "@/lib/schedule";
import { isoDate } from "@/lib/validators";

const Body = z.object({
  subjectId: z.uuid(),
  topicId: z.uuid().nullable().optional(),
  minutes: z.number().int().min(5).max(180),
  note: z.string().trim().max(200).optional(),
  studiedOn: isoDate.optional(),
});

/** "I studied Physics for 40 minutes" without the timer (e.g. at tuition). Earns less XP than Focus mode. */
export const POST = route(async (request: Request) => {
  const { db, user, profile } = await requireStudent();
  await rateLimit(db, `studylog:${user.id}`, 20, 86400);
  const body = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, [body.subjectId]);
  await assertOwned(db, "syllabus_topics", user.id, [body.topicId]);
  const today = isoDateInTz(new Date(), profile.timezone);
  const studiedOn = body.studiedOn && body.studiedOn <= today && body.studiedOn >= addDays(today, -2) ? body.studiedOn : today;
  const log = check(
    await db
      .from("study_logs")
      .insert({ user_id: user.id, subject_id: body.subjectId, topic_id: body.topicId ?? null, minutes: body.minutes, note: body.note ?? null, studied_on: studiedOn })
      .select()
      .single(),
    "save the study time",
  );
  return Response.json({ log }, { status: 201 });
});
