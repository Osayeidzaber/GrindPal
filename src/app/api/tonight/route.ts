import type { NextRequest } from "next/server";
import { check, getProfile, requireStudent, route } from "@/lib/api";
import { addDays, addMinutes, dayName, daysBetween, isoDateInTz } from "@/lib/schedule";

const BREAK_MIN = 10;
const REVISION_MIN = 20;

type Task = {
  id: string;
  title: string;
  type: string;
  status: string;
  due_date: string | null;
  planned_for: string | null;
  est_minutes: number | null;
  priority: number;
  subject_id: string | null;
  subjects: { name: string; color: string } | null;
};

/**
 * Tonight's plan. Plain rules, no AI, so it's instant and explainable:
 * overdue first, then due soonest, then priority; exams in the next 7 days add a revision block.
 */
export const GET = route(async (request: NextRequest) => {
  const { db: supabase, user } = await requireStudent();
  const profile = await getProfile(supabase, user.id);
  // The date query param feeds PostgREST filters — accept only a plain YYYY-MM-DD.
  const requested = request.nextUrl.searchParams.get("date");
  const today = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : isoDateInTz(new Date(), profile.timezone);
  const horizon = addDays(today, 3);

  const [tasksRes, examsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, type, status, due_date, planned_for, est_minutes, priority, subject_id, subjects(name, color)")
      .eq("user_id", user.id)
      .neq("status", "done")
      .is("parent_task_id", null)
      .or(`due_date.lte.${horizon},planned_for.lte.${today}`)
      .limit(50),
    supabase
      .from("exams")
      .select("id, title, exam_date, subject_id, subjects(name, color)")
      .eq("user_id", user.id)
      .gte("exam_date", today)
      .lte("exam_date", addDays(today, 7))
      .order("exam_date"),
  ]);
  // A task the student moved to a later night ("Too much tonight?") stays off tonight unless it's due by tomorrow.
  const tomorrow = addDays(today, 1);
  const tasks = ((check(tasksRes, "load tasks") ?? []) as unknown as Task[]).filter(
    (t) => !(t.planned_for && t.planned_for > today && (!t.due_date || t.due_date > tomorrow)),
  );
  const exams = check(examsRes, "load exams") ?? [];

  const rank = (t: Task) => (t.due_date ? daysBetween(today, t.due_date) : 99);
  tasks.sort((a, b) => rank(a) - rank(b) || a.priority - b.priority);

  let clock = (profile.study_start as string).slice(0, 5);
  const plan: Record<string, unknown>[] = [];

  for (const t of tasks) {
    const minutes = t.est_minutes ?? 30;
    const d = t.due_date ? daysBetween(today, t.due_date) : null;
    const urgency = d === null ? "none" : d < 0 ? "overdue" : d <= 1 ? "due_soon" : "upcoming";
    const reason =
      d === null ? "No deadline, planned for tonight."
      : d < 0 ? `Overdue by ${-d} ${(-d) === 1 ? "day" : "days"}.`
      : d === 0 ? "Due today."
      : d === 1 ? `Due tomorrow (${dayName(t.due_date!)}).`
      : `Due ${dayName(t.due_date!)}, in ${d} days.`;
    plan.push({ kind: "task", taskId: t.id, title: t.title, subject: t.subjects && { id: t.subject_id, ...t.subjects }, dueDate: t.due_date, start: clock, end: addMinutes(clock, minutes), minutes, urgency, reason });
    clock = addMinutes(clock, minutes + BREAK_MIN);
  }

  for (const e of exams) {
    const d = daysBetween(today, e.exam_date);
    plan.push({
      kind: "revision",
      examId: e.id,
      title: `Revise for ${e.title}`,
      subject: e.subjects && { id: e.subject_id, ...e.subjects },
      start: clock,
      end: addMinutes(clock, REVISION_MIN),
      minutes: REVISION_MIN,
      urgency: d <= 2 ? "due_soon" : "upcoming",
      reason: d === 0 ? "Exam is today." : `Exam in ${d} ${(d) === 1 ? "day" : "days"}: a short quiz keeps it fresh.`,
    });
    clock = addMinutes(clock, REVISION_MIN + BREAK_MIN);
  }

  const totalMinutes = plan.reduce((s, p) => s + (p.minutes as number), 0);
  return Response.json({ date: today, totalMinutes, items: plan });
});
