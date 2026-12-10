import { z } from "zod";
import { assertOwned, check, parseBody, requireStudent, route } from "@/lib/api";
import { daysBetween, isoDateInTz } from "@/lib/schedule";
import { isoDate } from "@/lib/validators";

/** Upcoming exams with a countdown. */
export const GET = route(async () => {
  const { db, user, profile } = await requireStudent();
  const today = isoDateInTz(new Date(), profile.timezone);
  const exams = check(
    await db.from("exams").select("id, title, exam_date, topic_ids, subject_id, subjects(name, color)").eq("user_id", user.id).gte("exam_date", today).order("exam_date"),
    "load exams",
  );
  return Response.json({ exams: (exams ?? []).map((e) => ({ ...e, daysLeft: daysBetween(today, e.exam_date) })) });
});

const Body = z.object({ title: z.string().trim().min(1).max(200), exam_date: isoDate, subject_id: z.uuid().nullable().optional(), topic_ids: z.array(z.uuid()).max(50).default([]) });

export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const body = await parseBody(request, Body);
  await assertOwned(db, "subjects", user.id, [body.subject_id]);
  await assertOwned(db, "syllabus_topics", user.id, body.topic_ids);
  const exam = check(await db.from("exams").insert({ ...body, user_id: user.id }).select().single(), "save the exam");
  return Response.json({ exam }, { status: 201 });
});
