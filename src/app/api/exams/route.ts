import { z } from "zod";
import { assertOwned, check, parseBody, requireStudent, route } from "@/lib/api";
import { daysBetween, isoDateInTz } from "@/lib/schedule";
import { isoDate } from "@/lib/validators";
import { loadChapters } from "@/lib/chapters";
import { readiness } from "@/lib/exam-plan";

/** Upcoming exams with a countdown and a rule-made readiness score (same chapters as the exam plan). */
export const GET = route(async () => {
  const { db, user, profile } = await requireStudent();
  const today = isoDateInTz(new Date(), profile.timezone);
  const exams = check(
    await db.from("exams").select("id, title, exam_date, topic_ids, subject_id, subjects(name, color)").eq("user_id", user.id).gte("exam_date", today).order("exam_date"),
    "load exams",
  );
  const top = exams?.length ? (await loadChapters(db, user.id)).chapters.filter((c) => !c.parent_id) : [];
  return Response.json({
    exams: (exams ?? []).map((e) => {
      const daysLeft = daysBetween(today, e.exam_date);
      const own = top.filter((c) => c.examIds.includes(e.id));
      return { ...e, daysLeft, readiness: readiness(own.length ? own : top.filter((c) => c.subject_id === e.subject_id), daysLeft) };
    }),
  });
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
