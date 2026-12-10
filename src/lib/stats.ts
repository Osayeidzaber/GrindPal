import "server-only";
import { check } from "@/lib/api";
import { addDays, daysBetween, isoDateInTz } from "@/lib/schedule";
import type { DB } from "@/lib/supabase/server";

// Shared numbers for the student's Progress page and the parent/teacher view.
// Every query filters by user_id explicitly (a guardian can read several students).

export function letterGrade(percent: number): string {
  if (percent >= 90) return "A*";
  if (percent >= 80) return "A";
  if (percent >= 70) return "B";
  if (percent >= 60) return "C";
  if (percent >= 50) return "D";
  if (percent >= 40) return "E";
  return "U";
}

/** Least-squares line through (0, y0), (1, y1)…; returns the value predicted at x = n. */
function predictNext(values: number[]): number | null {
  const n = values.length;
  if (n < 2) return null;
  const xMean = (n - 1) / 2;
  const yMean = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  values.forEach((y, x) => {
    num += (x - xMean) * (y - yMean);
    den += (x - xMean) ** 2;
  });
  const slope = den ? num / den : 0;
  return Math.max(0, Math.min(100, yMean + slope * (n - xMean)));
}

type Assessment = { id: string; subject_id: string; name: string; score: number; max_score: number; weight: number; taken_on: string };

/** Grade Tracker: current weighted grade, trend prediction, and what's needed to hit the target. */
export async function gradeSummary(db: DB, userId: string, nextWeight = 1) {
  const [subjectsRes, assessRes] = await Promise.all([
    db.from("subjects").select("id, name, color, target_percent").eq("user_id", userId).order("position"),
    db.from("assessments").select("id, subject_id, name, score, max_score, weight, taken_on").eq("user_id", userId).order("taken_on"),
  ]);
  const subjects = check(subjectsRes, "load subjects") ?? [];
  const assessments = (check(assessRes, "load grades") ?? []) as Assessment[];

  return subjects.map((s) => {
    const mine = assessments.filter((a) => a.subject_id === s.id);
    const percents = mine.map((a) => (100 * Number(a.score)) / Number(a.max_score));
    const totalWeight = mine.reduce((sum, a) => sum + Number(a.weight), 0);
    const weighted = totalWeight
      ? mine.reduce((sum, a, i) => sum + percents[i] * Number(a.weight), 0) / totalWeight
      : null;
    const predicted = predictNext(percents);
    const target = s.target_percent as number | null;
    // Score needed on the next assessment (of weight `nextWeight`) to bring the average up to target.
    let neededNext: number | null = null;
    if (target && weighted !== null) {
      neededNext = (target * (totalWeight + nextWeight) - weighted * totalWeight) / nextWeight;
    }
    return {
      subject: { id: s.id, name: s.name, color: s.color },
      assessments: mine.map((a, i) => ({ ...a, percent: Math.round(percents[i] * 10) / 10 })),
      currentPercent: weighted === null ? null : Math.round(weighted * 10) / 10,
      currentGrade: weighted === null ? null : letterGrade(weighted),
      predictedPercent: predicted === null ? null : Math.round(predicted * 10) / 10,
      predictedGrade: predicted === null ? null : letterGrade(predicted),
      trend: percents.length < 2 ? "not_enough_data" : percents[percents.length - 1] >= percents[0] ? "up" : "down",
      targetPercent: target,
      neededOnNext:
        neededNext === null ? null
        : neededNext > 100 ? { percent: null, note: "Target can't be reached with one more assessment. Keep going!" }
        : { percent: Math.max(0, Math.round(neededNext)), note: null },
      method: "Current = weighted average of your marks. Prediction = straight-line trend of your marks so far.",
    };
  });
}

/** Charts + numbers for the Progress page / guardian view. */
export async function progressStats(db: DB, userId: string, timeZone: string, days = 14) {
  const today = isoDateInTz(new Date(), timeZone);
  const from = addDays(today, -(days - 1));
  const weekStart = addDays(today, -6);

  const [focusRes, doneRes, openRes, quizRes, subjectsRes] = await Promise.all([
    db.from("focus_sessions").select("started_at, minutes, subject_id").eq("user_id", userId).gte("started_at", `${from}T00:00:00Z`).not("ended_at", "is", null),
    db.from("tasks").select("completed_at, subject_id").eq("user_id", userId).eq("status", "done").gte("completed_at", `${from}T00:00:00Z`),
    db.from("tasks").select("id, due_date").eq("user_id", userId).neq("status", "done").is("parent_task_id", null),
    db.from("quiz_attempts").select("score, total, created_at, quizzes(subject_id, mode)").eq("user_id", userId).gte("created_at", `${addDays(today, -60)}T00:00:00Z`).order("created_at"),
    db.from("subjects").select("id, name, color").eq("user_id", userId),
  ]);
  const focus = check(focusRes, "load focus time") ?? [];
  const done = check(doneRes, "load tasks") ?? [];
  const open = check(openRes, "load tasks") ?? [];
  const quizzes = (check(quizRes, "load quiz scores") ?? []) as unknown as { score: number; total: number; created_at: string; quizzes: { subject_id: string | null; mode: string } | null }[];
  const subjects = check(subjectsRes, "load subjects") ?? [];

  const day = (ts: string) => isoDateInTz(new Date(ts), timeZone);
  const daily = Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    return {
      date,
      studyMinutes: focus.filter((f) => day(f.started_at) === date).reduce((s, f) => s + (f.minutes ?? 0), 0),
      tasksDone: done.filter((t) => t.completed_at && day(t.completed_at) === date).length,
    };
  });

  // Streak: consecutive days (ending today or yesterday) with study time or a finished task
  let streak = 0;
  for (let i = daily.length - 1; i >= 0; i--) {
    const active = daily[i].studyMinutes > 0 || daily[i].tasksDone > 0;
    if (active) streak++;
    else if (i === daily.length - 1) continue; // today not started yet doesn't break it
    else break;
  }

  const bySubject = subjects.map((s) => ({
    subject: s,
    studyMinutes: focus.filter((f) => f.subject_id === s.id).reduce((sum, f) => sum + (f.minutes ?? 0), 0),
    tasksDone: done.filter((t) => t.subject_id === s.id).length,
  }));

  const week = daily.filter((d) => d.date >= weekStart);
  return {
    today,
    daily,
    bySubject,
    quizScores: quizzes.map((q) => ({
      date: day(q.created_at),
      percent: Math.round((100 * q.score) / Math.max(1, q.total)),
      subjectId: q.quizzes?.subject_id ?? null,
      mode: q.quizzes?.mode ?? "normal",
    })),
    totals: {
      studyMinutesThisWeek: week.reduce((s, d) => s + d.studyMinutes, 0),
      tasksDoneThisWeek: week.reduce((s, d) => s + d.tasksDone, 0),
      openTasks: open.length,
      overdueTasks: open.filter((t) => t.due_date && daysBetween(today, t.due_date) < 0).length,
      streakDays: streak,
    },
  };
}
