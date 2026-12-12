# GrindPal backend

One Next.js app on Vercel: pages in `src/app/...`, API in `src/app/api/...`.
Database/auth/storage: Supabase. AI: Gemini first, Groq fallback, OpenRouter free pool last (any OpenAI-compatible provider: one line in `src/lib/env.ts`). **Students own the data; parents and teachers sign up too but see a linked student's totals only, through `/api/family`.**

## Setup

1. Create a Supabase project. In **SQL Editor** run, in order:
   the four files in `supabase/migrations/` in name order (init → features_security → game → friends).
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

## Keeping AI calls low

All AI goes through `withAI` (`src/lib/ai/guard.ts`):
1. **Cache:** same feature + same input → saved answer, no call (scans by photo hash, diary by text+date, summaries/flashcards by note hash, chat by message).
2. **Allowance:** `AI_DAILY_LIMIT` calls per user per day (default 40) and `AI_MIN_GAP_SECONDS` between calls (default 4).
3. **Max 3 HTTP calls per request:** tries, repairs (bad JSON) and fallbacks to the next provider (busy, down, bad key) together. Providers without a key are skipped.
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
| `POST /api/auth/google` | `{ credential, nonce }` | Google ID token from Google's own button + the raw nonce; returns `{ profile, next }` (`/setup` on first login) |
| `GET /auth/oauth?provider=discord&next=/home` | link, not fetch | **Continue with Discord**: use a plain `<a href>` |
| `GET /auth/callback` | from Discord | sets the session; first login goes to `/setup` |

**Google login** never redirects through Supabase, so Google's screen says *GrindPal*, not the database address:
1. Google Cloud Console → OAuth consent screen: app name **GrindPal**, logo, your email.
2. Credentials → OAuth client ID (Web). **Authorized JavaScript origins:** `http://localhost:3000` and your deployed site. Put the Client ID in `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
3. Supabase → Authentication → Sign In / Providers → Google: enable it and add the same Client ID under **Client IDs** (no secret needed for this flow).
4. Page side: load `https://accounts.google.com/gsi/client`, make a random nonce, pass `sha256(nonce)` (hex) to `google.accounts.id.initialize({ client_id, nonce, callback })`, then POST `{ credential, nonce }` (raw nonce) here.

**Discord login:** discord.com/developers/applications → New Application (name it GrindPal: that's what Discord's screen shows) → OAuth2 → add Supabase's Discord callback URL as a redirect → paste Client ID + Secret into Supabase → Providers → Discord. Then Supabase → Authentication → URL Configuration → add `http://localhost:3000/auth/callback` and `https://<site>/auth/callback` to **Redirect URLs**.
New Google/Discord users get the nickname "Student" (real names are not copied: hackathon privacy rule) and pick a nickname in `/setup`.
| `GET /api/me` · `PATCH /api/me` | `{ nickname, grade, timezone, study_start, large_text, high_contrast, reduce_motion, theme }` | profile + **accessibility settings** |

### Setup: scan syllabus & timetable
| Route | Body | Returns |
|---|---|---|
| `POST /api/uploads` | multipart: `file`, `kind` = timetable \| syllabus \| diary | `{ upload: { id } }` |
| `POST /api/scan` | `{ uploadId }` | `{ report, draft }`. **`report`** = `status` (complete \| check \| retake), `summary`, `read[]` (what was read), `notRead[]` ({what, why}: what couldn't be read), `needsCheck[]` (unclear cells, missing days, no end times). |
| `POST /api/setup` | `{ mode, subjects?, timetable[], syllabus[], profile? }` | saves the checked draft |

### My Subjects
`GET/POST /api/subjects` (GET includes topics, % covered, open tasks, timetable slots) · `PATCH/DELETE /api/subjects/:id` (`name, color, icon, position, target_percent`) · `PATCH/DELETE /api/topics/:id` (`status: not_started|in_progress|covered`)

### Chapters (syllabus → progress)
| Route | Body / query | Returns |
|---|---|---|
| `POST /api/syllabus/scan` | multipart: `subjectId` + up to 6 photo `file`s, or 1 PDF `file` (10 MB), or `text` | `{ subjectId, draft:[{title, topics[], unclear}], report:{status, read, notRead[]}, cached, disclaimer }`. AI via withAI; files never stored |
| `GET /api/chapters?subject=&exam=` | | `{ chapters:[{id, subject_id, parent_id, title, position, status, percent_read, minutesStudied, lastStudiedAt, mastery, examIds}], subjects:[{subjectId, chapters, done, reading, percentRead, minutesStudied, mastery}] }`; with `exam`: that exam's chapters weakest first + `reason` |
| `POST /api/chapters` | `{ subjectId, chapters:[{title, topics[]}], replace?, source? }` | saved list (same shape as GET) |
| `PATCH /api/topics/:id` | `{ status?, percent_read?, title?, position? }` | status ↔ % kept in sync by trigger |
| `GET/PATCH /api/setup/progress` | `{ done? \| skip? \| undo?: step, dismissed? }` | `{ steps:[{key,title,href,done,skipped}], finished, total, next, dismissed }` |

Minutes per chapter come from `focus_sessions.topic_id` / `study_logs.topic_id` (view `topic_minutes`); mastery = rules over practice tests + past-paper mistakes (`src/lib/chapters.ts`). See `docs/CONNECTED.md`.

### My Work
| Route | Notes |
|---|---|
| `POST /api/diary` `{ content, date?, uploadId? }` | AI finds the work; due dates computed from the timetable. Returns draft `tasks[]` + `exams[]`, each with a `reason`, and `report.notUnderstood[]`. |
| `GET /api/tasks?status=open&subject=&from=&to=` · `POST /api/tasks` `{ tasks[], exams[], diaryEntryId? }` | |
| `PATCH/DELETE /api/tasks/:id` | tick done, rename, move, reorder |
| `GET /api/tonight?date=` | tonight's plan with time slots + reasons (rules, no AI) |
| `GET/POST /api/exams` · `PATCH/DELETE /api/exams/:id` | countdown in `daysLeft`; `topic_ids` = chapters the exam covers |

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
| `GET/POST /api/focus` `{ taskId?, subjectId?, topicId?, minutes? }` · `POST /api/focus/:id/stop` | **Focus mode**: server-timed sessions feed Progress and goals |

## Game layer (keeps it fun; all rules, no AI)

XP and coins are written only by database triggers/functions (each thing pays once), so they can't be faked.
Quest done 20+ XP (+50% on time) · focus 2 XP/min · quiz 10/correct (15 hard) · flashcard 2 · manual study log 1/min (max 120/day).
Level L needs 50×(L−1)×L XP.

| Route | Notes |
|---|---|
| `GET /api/game` (read-only) · `POST /api/game` (same, but first spends a streak freeze for a missed day and pays new achievements) | level, coins, streak (+freezes), companion mood + line (vibe: formal/fun/brainrot), per-subject study time + mastery, `nextUp` (what to study next, with reasons), 3 daily missions, exam bosses (exams from the diary become bosses; subject XP = damage), achievements, recent XP, weekly recap |
| `POST /api/game/missions/claim` `{ key }` · `POST /api/game/bosses/claim` `{ examId }` | re-checked on the server, then signed with `CLAIM_SECRET`; `claim_reward` rejects unsigned claims |
| `GET/POST /api/game/shop` `{ item }` · `POST /api/game/equip` `{ slot, item }` | cosmetics + streak freezes only |
| `GET /api/study` · `POST /api/study/log` `{ subjectId, topicId?, minutes, note? }` | study time per subject; log time studied without the timer |
| `GET/POST /api/friends` `{ code }` · `POST /api/friends/:id` `{ accept }` · `DELETE /api/friends/:id` | add by friend code |
| `GET /api/leaderboard?days=1\|7\|30` | me + friends: points, homework done, study minutes, homework per subject. Friends see totals only. |

Companions: Kai, Mochi, Volt, Sora (original characters). Set with `PATCH /api/me` `{ companion, companion_name, vibe }`.

## Guide rules → where they're handled

- Live AI replies include `disclaimer` ("AI can make mistakes…"): show it.
- AI content is a draft the student checks (scans, diary tasks, flashcards); output is validated, never saved unchecked.
- No real names: nickname only. Photos are deleted after reading. The guide also says not to collect real passwords:
  for the demo, use sample accounts and tell testers not to reuse a real password.
- Study-buddy: simple, safe well-being tips only; no medical advice.

### Added Dec 2026 (connected workflow)
| Route | Body | Returns |
|---|---|---|
| `POST /api/transcribe` | multipart `audio` (≤8 MB), `lang?` | `{ text }`. OpenAI Whisper on Groq, Gemini fallback; withAI allowance + cache; audio not stored. Browser falls back to its own Web Speech API if this fails |
| `GET /api/quiz/wrong` | | `{ wrong:[{question, options, chosen, answer, explanation, topic, subject}], total }`, questions missed and not since answered right. Uses `my_submitted_quizzes()` (security definer, submitted tests only) |
| `GET /api/tonight?light=1` | | "I'm overwhelmed": the 2 most urgent items, ≤25 min each, plus `waiting` count |
| `POST /api/diary` | `uploadIds[]` (≤6 per call) | several diary pages or class-chat screenshots in one AI call |

Changes: `/api/tonight` revision items name the exam's weakest chapter (`topicId`, via `chaptersToRevise`). Next-up (`src/lib/game/state.ts`) picks a real chapter id. Quiz submit files missed topics UNDER the tested chapter (never as new chapters).
