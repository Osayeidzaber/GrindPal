import { check, requireStudent, route } from "@/lib/api";

/** Settings → Download my data: everything the student owns, as one JSON file. */
export const GET = route(async () => {
  const { db, user, profile } = await requireStudent();
  const own = (table: string, cols = "*") => db.from(table).select(cols).eq("user_id", user.id).limit(5000);
  const [subjects, topics, tasks, exams, notes, flashcards, grades, goals, focus] = await Promise.all(
    ["subjects", "syllabus_topics", "tasks", "exams", "notes", "flashcards", "assessments", "goals", "focus_sessions"].map((t) => own(t)),
  );
  const data = {
    exportedAt: new Date().toISOString(),
    profile: { nickname: profile.nickname, grade: profile.grade },
    subjects: check(subjects, "export"),
    topics: check(topics, "export"),
    tasks: check(tasks, "export"),
    exams: check(exams, "export"),
    notes: check(notes, "export"),
    flashcards: check(flashcards, "export"),
    marks: check(grades, "export"),
    goals: check(goals, "export"),
    focusSessions: check(focus, "export"),
  };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="grindpal-my-data.json"' },
  });
});
