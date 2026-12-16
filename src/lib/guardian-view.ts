import "server-only";
import { letterGrade, predictNext } from "@/lib/stats";
import { addDays } from "@/lib/schedule";

export type RawGuardianView = {
  viewer: { role: "parent" | "teacher"; linkedAt: string };
  student: { nickname: string; grade: number | null };
  today: string;
  daily: { date: string; studyMinutes: number; tasksDone: number }[];
  focusSessions: { startedAt: string; minutes: number; subject: string | null; color: string | null }[];
  subjects: { id: string; name: string; color: string; targetPercent: number | null; studyMinutes: number; assessments: { percent: number; weight: number; takenOn: string }[] }[];
  quizScores: { date: string; percent: number; mode: string }[];
  tasks: { open: number; overdue: number; dueThisWeek: number };
  exams: { title: string; date: string; subject: string | null; color: string | null }[];
};

/** Adds the same grade maths the student sees on /progress: weighted current grade + straight-line prediction. */
export function shapeGuardianView(v: RawGuardianView) {
  const week = v.daily.slice(-7);
  const prev = v.daily.slice(-14, -7);
  const recentQuiz = v.quizScores.slice(-10);
  const grades = v.subjects.map((s) => {
    const p = s.assessments.map((a) => Number(a.percent));
    const w = s.assessments.reduce((sum, a) => sum + Number(a.weight), 0);
    const current = w ? s.assessments.reduce((sum, a, i) => sum + p[i] * Number(a.weight), 0) / w : null;
    const predicted = predictNext(p);
    return {
      subjectId: s.id,
      name: s.name,
      color: s.color,
      marks: p.length,
      targetPercent: s.targetPercent,
      currentPercent: current === null ? null : Math.round(current),
      currentGrade: current === null ? null : letterGrade(current),
      predictedPercent: predicted === null ? null : Math.round(predicted),
      predictedGrade: predicted === null ? null : letterGrade(predicted),
      trend: p.length < 2 ? null : p[p.length - 1] >= p[0] ? "up" : "down",
    };
  });
  const weekMinutes = week.reduce((s, d) => s + d.studyMinutes, 0);
  const prevWeekMinutes = prev.reduce((s, d) => s + d.studyMinutes, 0);
  const activeDays = week.filter((d) => d.studyMinutes > 0 || d.tasksDone > 0).length;
  const quizAverage = recentQuiz.length ? Math.round(recentQuiz.reduce((s, q) => s + Number(q.percent), 0) / recentQuiz.length) : null;
  const weekAhead = v.exams.filter((e) => e.date >= v.today && e.date <= addDays(v.today, 7));
  const belowTarget = grades.filter((g) => g.targetPercent !== null && g.currentPercent !== null && g.currentPercent < g.targetPercent);
  const report = [
    `Studied ${weekMinutes} min on ${activeDays} of the last 7 days${prevWeekMinutes ? ` (${weekMinutes >= prevWeekMinutes ? "up" : "down"} from ${prevWeekMinutes} min the week before)` : ""}.`,
    quizAverage !== null ? `Practice quizzes averaged ${quizAverage}% over the last ${recentQuiz.length}.` : null,
    v.tasks.overdue ? `${v.tasks.overdue} piece${v.tasks.overdue === 1 ? " of homework is" : "s of homework are"} overdue.` : "No overdue homework.",
    weekAhead.length ? `Coming up this week: ${weekAhead.map((e) => `${e.title} (${e.date})`).join(", ")}.` : null,
    belowTarget.length ? `Below target in ${belowTarget.map((g) => `${g.name} (${g.currentPercent}% vs ${g.targetPercent}%)`).join(", ")}.` : null,
  ].filter((x): x is string => x !== null);
  return {
    ...v,
    summary: { weekMinutes, prevWeekMinutes, weekDone: week.reduce((s, d) => s + d.tasksDone, 0), activeDays, quizAverage, quizCount: recentQuiz.length, hardModeUsed: recentQuiz.some((q) => q.mode === "hard") },
    grades,
    report,
  };
}

export type GuardianView = ReturnType<typeof shapeGuardianView>;
