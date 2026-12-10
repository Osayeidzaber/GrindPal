# GrindPal backend

Next.js (App Router) on Vercel + Supabase (Postgres, Auth, Storage) + OpenRouter free models.
Frontend and backend live in the same app: pages in `src/app/...`, API in `src/app/api/...`.

## Setup

1. Create a Supabase project. In **SQL Editor**, run `supabase/migrations/20261210000000_init.sql`
   (or `npx supabase link` then `npx supabase db push`).
2. Supabase → Authentication → URL Configuration: Site URL = your Vercel URL; add
   `http://localhost:3000/auth/callback` and `https://<your-app>.vercel.app/auth/callback` to Redirect URLs.
   For Google login, enable the Google provider.
3. Copy `.env.example` → `.env.local` and fill in. Add the same variables in Vercel.
4. `npm run dev`

## Who does what

| Concern | Where |
|---|---|
| Sign up / log in / Google | Browser: `createClient()` from `@/lib/supabase/client` → `supabase.auth.signUp({ email, password, options: { data: { nickname, grade, role }, emailRedirectTo: origin + "/auth/callback" } })`. A profile row is created automatically. |
| Session refresh + redirect to /login | `src/proxy.ts` |
| Simple reads/writes (subjects, tasks tick/edit, goals, focus sessions, profile) | Browser or server Supabase client directly. Row Level Security limits every row to its owner. |
| Photo upload | Browser: `supabase.storage.from("uploads").upload(`${user.id}/${crypto.randomUUID()}.jpg`, file)` then insert a row in `uploads` (`kind`, `storage_path`). |
| AI + anything that must be trusted | API routes below |

## API routes (all need a logged-in user, all reply JSON, errors are `{ error }`)

| Route | Body | Returns |
|---|---|---|
| `POST /api/scan` | `{ uploadId }` (timetable or syllabus photo) | `{ kind, draft, disclaimer }`. A draft only: show it, let the student fix it, then call `/api/setup`. |
| `POST /api/setup` | `{ mode: "replace"\|"merge", subjects?, timetable: [{subject, day, start, end?, room?}], syllabus: [{subject, topics[]}], profile? }` | Saves subjects, timetable and topics; marks profile onboarded. |
| `POST /api/diary` | `{ content, date?, uploadId? }` | `{ diaryEntryId, tasks[], exams[] }` drafts. Each has a `reason` explaining its due date (computed from the timetable, not guessed by the AI). |
| `POST /api/tasks` | `{ diaryEntryId?, tasks[], exams[] }` | Saves confirmed drafts. |
| `GET /api/tonight?date=` | n/a | `{ totalMinutes, items: [{ title, subject, start, end, urgency, reason }] }`. Rule-based, no AI. |
| `POST /api/quiz` | `{ subjectId?, topics[], notes?, mode: "normal"\|"hard", count }` | `{ quizId, secondsPerQuestion, questions: [{question, options}] }`. No answers sent. |
| `POST /api/quiz/:id/submit` | `{ answers: (0-3\|null)[], timeTakenS }` | `{ score, total, percent, review[] }` with answers + explanations. Graded in the database. |
| `POST /api/explain` | `{ message, subject?, history? }` | `{ reply }` (study-buddy chat / "Explain this to me"). |

## Useful tables/views for the frontend

`profiles`, `subjects`, `timetable_slots` (`day_of_week` 0 = Sunday), `syllabus_topics`, `tasks`, `exams`,
`goals` + view `goal_progress` (`current_value` computed from tasks, focus minutes or quiz scores),
`quiz_attempts`, `focus_sessions` (`minutes` computed), `guardian_links`.

Parent/teacher view: the student inserts a row in `invite_codes` (code auto-generated), shares the code,
the guardian calls `supabase.rpc("redeem_invite", { p_code })`, and can then read (never edit) that student's data.

## Safety rules from the hackathon guide, and where they're handled

- AI replies always include `disclaimer` ("AI can make mistakes…"): show it in the UI.
- Scans and diary results are drafts the student confirms before saving.
- AI output is validated with zod and retried; invalid output is never saved.
- Quiz answers stay server-side until submit; scores can only be written by the grading function.
- Study-buddy prompt: no medical advice; guides rather than doing homework.
