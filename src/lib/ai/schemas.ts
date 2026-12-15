import { z } from "zod";

const hhmm = z.string().regex(/^\d{1,2}:\d{2}$/, "time as HH:MM");

/** What the AI says it could not read, so the student knows what to check or retake. */
const notRead = z
  .array(z.object({ what: z.string().min(1).max(160), why: z.string().min(1).max(200) }))
  .max(30)
  .default([]);
const quality = z.enum(["clear", "partly_clear", "hard_to_read", "not_a_match"]);

// ── Photo scan: timetable ──
export const timetableScan = z.object({
  image_quality: quality,
  classes: z
    .array(
      z.object({
        subject: z.string().min(1).max(60),
        day: z.union([z.number().int().min(0).max(6), z.string().min(2)]),
        start: hhmm,
        end: hhmm.nullable().optional(),
        room: z.string().max(40).nullable().optional(),
        unclear: z.boolean().optional(),
      }),
    )
    .max(80),
  not_read: notRead,
});
export type TimetableScan = z.infer<typeof timetableScan>;

// ── Photo scan: syllabus ──
export const syllabusScan = z.object({
  image_quality: quality,
  subjects: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        topics: z.array(z.string().min(1).max(200)).max(60),
        unclear_topics: z.array(z.string().max(200)).max(20).optional(),
      }),
    )
    .max(20),
  not_read: notRead,
});
export type SyllabusScan = z.infer<typeof syllabusScan>;

// ── Diary → tasks ──
export const diaryExtraction = z.object({
  items: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        subject: z.string().max(60).nullable(),
        type: z.enum(["homework", "test", "project", "revision", "other"]),
        due: z.discriminatedUnion("kind", [
          z.object({ kind: z.literal("next_class") }),
          z.object({ kind: z.literal("weekday"), day: z.string().min(2) }),
          z.object({ kind: z.literal("date"), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
          z.object({ kind: z.literal("in_days"), days: z.number().int().min(0).max(60) }),
          z.object({ kind: z.literal("none") }),
        ]),
        est_minutes: z.number().int().min(5).max(300).nullable().optional(),
        already_done: z.boolean().optional(),
        topics: z.array(z.string().max(120)).max(10).optional(),
      }),
    )
    .max(25),
  not_understood: z.array(z.string().max(200)).max(10).default([]),
});
export type DiaryExtraction = z.infer<typeof diaryExtraction>;

// ── Quiz ──
export const quizSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(5).max(600),
        options: z.array(z.string().min(1).max(200)).length(4),
        answer_index: z.number().int().min(0).max(3),
        explanation: z.string().min(1).max(600),
        wrong_reasons: z.array(z.string().max(260)).length(4).optional(),
        topic: z.string().max(120).optional(),
      }),
    )
    .min(1)
    .max(20),
});
export type Quiz = z.infer<typeof quizSchema>;

// ── Note summary ──
export const noteSummary = z.object({
  key_points: z.array(z.string().min(1).max(300)).min(1).max(10),
  key_terms: z.array(z.object({ term: z.string().max(80), meaning: z.string().max(240) })).max(10).default([]),
  cards: z.array(z.object({ front: z.string().min(1).max(300), back: z.string().min(1).max(600) })).max(12).default([]),
  self_check: z.array(z.string().min(1).max(240)).max(4).default([]),
});

// ── Flashcards from notes ──
export const flashcardSet = z.object({
  cards: z.array(z.object({ front: z.string().min(1).max(300), back: z.string().min(1).max(600) })).min(1).max(20),
});

// ── Teach Pal: the student explains a topic; the AI marks the explanation ──
export const teachFeedback = z.object({
  score: z.number().int().min(0).max(100),
  verdict: z.string().min(1).max(160),
  gotRight: z.array(z.string().min(1).max(200)).max(5),
  missing: z.array(z.string().min(1).max(200)).max(5),
  wrong: z.array(z.object({ said: z.string().min(1).max(200), fix: z.string().min(1).max(300) })).max(4),
  cards: z.array(z.object({ front: z.string().min(1).max(300), back: z.string().min(1).max(600) })).max(5),
  followUp: z.string().min(1).max(200),
});

// ── Syllabus → chapters for one subject (PDF or several photos) ──
export const chapterScan = z.object({
  image_quality: quality,
  chapters: z
    .array(z.object({ title: z.string().min(1).max(200), topics: z.array(z.string().min(1).max(200)).max(40).default([]), unclear: z.boolean().optional() }))
    .max(80),
  not_read: notRead,
});
export type ChapterScan = z.infer<typeof chapterScan>;
