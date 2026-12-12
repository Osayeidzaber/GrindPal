# GrindPal: one connected workflow

## What the established apps do (research, Dec 2026)
- **My Study Life**: subject is the parent of everything; classes (timetable), tasks and exams all hang off a subject; tasks can be linked to an exam.
- **Save My Exams / Seneca / StudySmarter**: content is organised by the exam board's specification. Spec → topic checklist you tick off → topic quizzes → a revision planner that works back from the exam date and spreads the weak or unread topics over the days left.
- **Khan Academy**: unit → skills; every skill has a mastery level (Attempted → Familiar → Proficient → Mastered) raised by quizzes/unit tests; course % = skills mastered.
- **Anki / Quizlet / Brainscape**: cards belong to a deck (a subject/topic); the scheduler only shows cards that are due today, capped per day; that queue is the daily review.
- **Forest**: a focus session gets a tag (subject/activity); time per tag rolls up into stats. On its own it doesn't link to tasks.
- **Todoist / Notion student templates**: Subject → Assignments/Exams relations; a "Today" view filters what's due; Notion templates add a per-course "topics" table with a status column (Not started / In progress / Done).
- **Google Classroom**: class → topic → assignments with due dates; "To-do" view aggregates.
- **Onboarding**: all of them ask for 1–3 things first (subject/class, one task), then show a setup checklist that fills in as you use the app.

## GrindPal's loop (one sentence)
Diary photo / syllabus → **subjects** → **chapters** (topics) → tasks, exams, cards, tests point at chapters → **focus sessions** on a chapter → chapter **progress & mastery** → **tonight's plan** picks the weakest chapters for the nearest exam plus tonight's homework.

```
syllabus (PDF/photos) ─AI─► chapters (syllabus_topics) ◄── exams.topic_ids
diary photo ─AI─► tasks + exams ─────────────┐            ▲
                                              ▼            │ minutes (topic_minutes view)
                     tonight's plan ◄── chapter progress ◄─┴── focus_sessions.topic_id / study_logs.topic_id
                                              ▲
                     practice tests / past papers (mastery by chapter title)  · flashcards/notes (topic text)
```

## Feature map
| Feature | Becomes |
|---|---|
| Snap diary | Input: makes tasks + exams for a subject (unchanged) |
| Setup syllabus scan | Input: makes the chapter list (`/api/syllabus/scan` → `/api/chapters`) |
| Subjects / Subject focus / Study space | The subject page: chapters with progress, papers, notes, cards |
| Topics (Study space tab) | Same rows as chapters (`syllabus_topics`) |
| Exam + exam plan | Exam picks its chapters; plan ranks them by `GET /api/chapters?exam=` |
| Past papers, practice tests | Feed chapter **mastery** (matched by chapter title) |
| Flashcards, notes | Attach to a chapter by `topic` text (existing); Revise = due cards |
| Focus | Start on a chapter (`topicId`); minutes roll up to chapter + subject |
| Progress | Adds per-subject chapters done / % read / mastery from `/api/chapters` |
| Goals, rewards, friends | Stay as motivation on top; no new links |
| Plan / Tonight | Output: homework + weakest chapters of the next exam |
| Settings | Account only; setup checklist lives on Today |

## Redundant / overlapping
- "Subject focus" vs Study space vs Subjects page: one subject page is enough.
- "Topics" tab vs syllabus scan topics vs quiz weak topics: all are now `syllabus_topics` rows (quiz weak topics already insert there).
- Exam techniques is static content; keep it inside Learn, not a separate section.
- `/plan` vs `/tonight` vs Focus "study plan": one plan (tonight), Focus just runs it.

## Data-model changes (migration `20261225000000_connected_chapters.sql`, not pushed)
- `syllabus_topics`: + `parent_id` (sub-topic of a chapter), `percent_read` 0–100, `source` (manual/scan/setup), `updated_at`. Status reused: not_started = Not started, in_progress = Reading, covered = Done. Trigger keeps status and % in sync.
- `focus_sessions.topic_id`, `study_logs.topic_id` (nullable). `start_focus(p_task, p_subject, p_topic)` replaces the 2-arg version and fills the subject from the chapter.
- View `topic_minutes` (security_invoker): minutes studied + last studied per chapter, from server-timed data only (can't be faked).
- `exams.topic_ids` (already existed) = chapters an exam covers; GIN index added; now editable via PATCH.
- New table `setup_progress` (RLS): manual ticks, skips, dismissed. Most steps are detected from data.
- Mastery is computed, not stored (rules in `src/lib/chapters.ts`).

## Frontend hooks needed
- Subject page: `GET /api/chapters?subject=<id>` → list with status / % / minutes / mastery; edit with `PATCH /api/topics/:id { status | percent_read }`.
- Add syllabus: multipart `POST /api/syllabus/scan` (`subjectId` + `file`×≤6 photos or 1 PDF, or `text`) → show `draft` + `report` for checking → `POST /api/chapters { subjectId, chapters:[{title, topics[]}], replace, source:"scan" }`.
- Focus: pass `topicId` to `POST /api/focus` (chapter picker after the subject); manual log: `topicId` on `POST /api/study/log`.
- Exam form: chapter checklist → `topic_ids` on `POST /api/exams` / `PATCH /api/exams/:id`. Exam plan page: `GET /api/chapters?exam=<id>` (weakest first, with `reason`).
- Today: setup checklist card from `GET /api/setup/progress`; buttons `PATCH /api/setup/progress { done | skip | undo | dismissed }`.
- Progress: per-subject `subjects[]` rollup from `GET /api/chapters`.

## Not done yet
- Tonight (`/api/tonight`) and the exam plan AI prompt don't yet read chapter progress; next step is to append `chaptersToRevise()` picks for the nearest exam.
- PDF reading relies on the vision provider accepting PDF data URLs (Gemini does; others fall back/fail). Photos and pasted text work everywhere.
- Migration is written but not applied (run `npx supabase db push --remote --dry-run` when the owner asks).
