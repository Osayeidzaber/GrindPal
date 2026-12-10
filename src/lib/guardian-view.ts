import "server-only";
import { letterGrade, predictNext } from "@/lib/stats";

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
  return {
    ...v,
    summary: {
      weekMinutes: week.reduce((s, d) => s + d.studyMinutes, 0),
      prevWeekMinutes: prev.reduce((s, d) => s + d.studyMinutes, 0),
      weekDone: week.reduce((s, d) => s + d.tasksDone, 0),
      activeDays: week.filter((d) => d.studyMinutes > 0 || d.tasksDone > 0).length,
      quizAverage: recentQuiz.length ? Math.round(recentQuiz.reduce((s, q) => s + Number(q.percent), 0) / recentQuiz.length) : null,
      quizCount: recentQuiz.length,
      hardModeUsed: recentQuiz.some((q) => q.mode === "hard"),
    },
    grades: v.subjects.map((s) => {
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
    }),
  };
}

export type GuardianView = ReturnType<typeof shapeGuardianView>;
