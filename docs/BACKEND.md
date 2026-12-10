# GrindPal backend

One Next.js app on Vercel: pages in `src/app/...`, API in `src/app/api/...`.
Database/auth/storage: Supabase. AI: free models through OpenRouter. **Student-only app.**

## Setup

1. Create a Supabase project. In **SQL Editor** run, in order:
   `supabase/migrations/20261210000000_init.sql`, then `supabase/migrations/20261210010000_features_security.sql`.
2. Supabase → Authentication → URL Configuration: Site URL = your Vercel URL.
3. Supabase → Authentication → Email Templates: point links at OUR domain so users never see the provider:
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/setup`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
4. `.env.example` → `.env.local`; add the same variables in Vercel. None are `NEXT_PUBLIC_`.
5. `npm run dev`

## Security model

- **The browser only talks to `/api/*` on our own domain.** No database client, URL or key is shipped to the browser
  (checked: the built browser bundle contains no provider names). CSP `connect-src 'self'` enforces it.
- Session lives in an `httpOnly`, `SameSite=Lax` cookie named `gp_session`.
- `src/proxy.ts`: refreshes the session, redirects logged-out users to `/login`, and **rejects cross-site POST/PATCH/DELETE** to the API (CSRF).
- Every route: input validated with zod, size-limited, errors are generic (details only in server logs).
- Database: Row Level Security on every table (each user sees only their own rows), and the API also filters by `user_id`
  and checks that linked ids (subject, note, task) belong to the user.
- Quiz answers never leave the server before submit; scores are computed and written only by the database function.
- Focus time comes from the database clock (`start_focus` / `stop_focus`), so it can't be faked.
- Rate limits (stored in the DB, work across Vercel instances): sign-up 5/hour/IP, login 20/15 min/IP + 8/15 min/email,
  password reset 5/hour/IP, uploads 30/hour/user. IPs/emails are stored only as salted hashes.
- Photos: type checked by file bytes (JPG/PNG/WEBP, max 5 MB), stored privately per user, and **deleted right after they're read**.
- Security headers: CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy; `X-Powered-By` removed.

## Keeping OpenRouter calls low

All AI goes through `withAI` (`src/lib/ai/guard.ts`):
1. **Cache:** same feature + same input → saved answer, no call (scans by photo hash, diary by text+date, summaries/flashcards by note hash, chat by message).
2. **Allowance:** `AI_DAILY_LIMIT` calls per user per day (default 40) and `AI_MIN_GAP_SECONDS` between calls (default 4).
3. **Max 2 HTTP calls per request:** one try, plus either one repair (bad JSON) or one fallback model (busy).
4. Tonight's plan, grades, progress and goals use plain rules: **no AI at all**.

`GET /api/me` returns `ai.usedToday` / `ai.dailyLimit` for the UI.

## API (all JSON; errors are `{ error }`; everything except auth needs a logged-in user)

### Account
| Route | Body / query | Notes |
|---|---|---|
| `POST /api/auth/signup` | `{ email, password, nickname, grade? }` | `{ needsEmailConfirmation }` |
| `POST /api/auth/login` | `{ email, password }` | sets the session cookie |
| `POST /api/auth/logout` | n/a | |
| `POST /api/auth/forgot` | `{ email }` | same reply whether or not the account exists |
| `POST /api/auth/reset` | `{ password }` | after opening the reset link |
| `GET /api/me` · `PATCH /api/me` | `{ nickname, grade, timezone, study_start, large_text, high_contrast, reduce_motion, theme }` | profile + **accessibility settings** |

### Setup: scan syllabus & timetable
| Route | Body | Returns |
|---|---|---|
| `POST /api/uploads` | multipart: `file`, `kind` = timetable \| syllabus \| diary | `{ upload: { id } }` |
| `POST /api/scan` | `{ uploadId }` | `{ report, draft }`. **`report`** = `status` (complete \| check \| retake), `summary`, `read[]` (what was read), `notRead[]` ({what, why}: what couldn't be read), `needsCheck[]` (unclear cells, missing days, no end times). |
| `POST /api/setup` | `{ mode, subjects?, timetable[], syllabus[], profile? }` | saves the checked draft |

### My Subjects
`GET/POST /api/subjects` (GET includes topics, % covered, open tasks, timetable slots) · `PATCH/DELETE /api/subjects/:id` (`name, color, icon, position, target_percent`) · `PATCH/DELETE /api/topics/:id` (`status: not_started|in_progress|covered`)

### My Work
| Route | Notes |
|---|---|
| `POST /api/diary` `{ content, date?, uploadId? }` | AI finds the work; due dates computed from the timetable. Returns draft `tasks[]` + `exams[]`, each with a `reason`, and `report.notUnderstood[]`. |
| `GET /api/tasks?status=open&subject=&from=&to=` · `POST /api/tasks` `{ tasks[], exams[], diaryEntryId? }` | |
| `PATCH/DELETE /api/tasks/:id` | tick done, rename, move, reorder |
| `GET /api/tonight?date=` | tonight's plan with time slots + reasons (rules, no AI) |
| `GET/POST /api/exams` · `DELETE /api/exams/:id` | countdown in `daysLeft` |

### My Learning
| Route | Notes |
|---|---|
| `GET/POST /api/notes` · `GET/PATCH/DELETE /api/notes/:id` | |
| `POST /api/notes/:id/summarise` | AI key points + key terms (re-used until the note changes) |
| `POST /api/notes/:id/flashcards` `{ count }` | AI draft cards → save chosen ones with `POST /api/flashcards` |
| `GET /api/flashcards?subject=&due=1` · `POST /api/flashcards` `{ cards[] }` | |
| `PATCH /api/flashcards/:id` `{ review: "knew"\|"forgot" }` or `{ front, back }` | spaced repetition (boxes 1–5) |
| `POST /api/quiz` `{ subjectId?, topics[], noteId?, mode: normal\|hard, count }` | **Hard mode** = harder questions, 25 s vs 60 s per question. No answers returned. |
| `GET /api/quiz` · `GET /api/quiz/:id` | history; retake (no answers) |
| `POST /api/quiz/:id/submit` `{ answers[], timeTakenS }` | score, review with explanations, `weakTopics` |
| `POST /api/explain` `{ message, subject?, history? }` | study-buddy chat / "Explain this to me" |

### My Progress (Level 2/3)
| Route | Notes |
|---|---|
| `GET /api/progress?days=14` | chart data: daily study minutes + tasks done, quiz score trend, per-subject time, streak, totals |
| `GET /api/grades?nextWeight=1` · `POST /api/grades` · `PATCH/DELETE /api/grades/:id` | **Grade Tracker**: current weighted grade, predicted grade (trend line), score needed on the next assessment to hit `target_percent` |
| `GET/POST /api/goals` · `PATCH/DELETE /api/goals/:id` | kinds: tasks, study_minutes, quiz_score, custom; progress computed live |
| `GET/POST /api/focus` · `POST /api/focus/:id/stop` | **Focus mode**: server-timed sessions feed Progress and goals |

## Guide rules → where they're handled

- Live AI replies include `disclaimer` ("AI can make mistakes…"): show it.
- AI content is a draft the student checks (scans, diary tasks, flashcards); output is validated, never saved unchecked.
- No real names: nickname only. Photos are deleted after reading. The guide also says not to collect real passwords:
  for the demo, use sample accounts and tell testers not to reuse a real password.
- Study-buddy: simple, safe well-being tips only; no medical advice.
