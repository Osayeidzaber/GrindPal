# GrindPal: project handbook

The technical map of GrindPal: what's where, how the parts connect, and the rules the code follows.
For *why* things are the way they are (the brief, decisions, open items) read [CONTEXT.md](CONTEXT.md).
For working rules read [AGENTS.md](AGENTS.md). Every API route is listed in [docs/BACKEND.md](docs/BACKEND.md).

Last updated: 11 Dec 2026.

---

## 1. What it is

A study app for secondary students (about Grade 7–12, O/A Level, SSC/HSC). The school diary is the way in:

1. The student snaps or types today's diary page.
2. Rules read clear lines; AI reads messy handwriting. The student ticks what's right.
3. Items become tasks and exams with real dates, worked out from their timetable.
4. **Tonight** builds the plan; **Focus** times the work; **Study** quizzes and drills the weak parts.
5. **Study space** keeps papers, notes and topics per subject; **Progress** shows marks and a predicted grade.
6. A linked parent or teacher sees totals only.

Mascot: **Pal** (moods: grind, focus, done, panic, sleepy, thinking). The tone is calm and a bit funny; XP, streaks, missions and bosses exist but the UI is a study app, not a game.

---

## 2. Stack

| Part | Choice |
|---|---|
| Framework | Next.js **16.5** (App Router, Turbopack) + React **19.3**. Not the Next.js you remember: read `node_modules/next/dist/docs/` before using an API. Middleware lives in `src/proxy.ts` |
| Database, auth, files | Supabase (Postgres, Auth, Storage), **server-side only** |
| Validation | zod 4 |
| Styling | Plain CSS design system (`src/app/(app)/app.css`, `kit.css`), landing CSS (`src/app/landing*.css`). Tailwind v4 is only used for a few legacy tokens in `globals.css` |
| Motion | `motion` (Motion for React), GSAP + ScrollTrigger (landing), React Bits / Cult UI / Magic UI components |
| AI | Gemini, Groq, Cerebras, OpenRouter (optional GitHub Models, Mistral), all called from our server |
| Hosting | Vercel. Repo: `github.com/Osayeidzaber/GindPal`, branch `master` |

---

## 3. Run, check, deploy

```bash
npm install
cp .env.example .env.local        # Supabase URL + publishable key, HASH_SALT, ≥1 AI key, CLAIM_SECRET, DEMO_*
npm run dev                       # http://localhost:3000 (only one next dev per folder; reuse it)
```

| Command | Does |
|---|---|
| `npm run check` | `next typegen` + `tsc` + lint + the rule self-checks. Run before handing work over |
| `npm run test:rules` | `src/lib/*.check.ts`: balance, exam-plan, note-match, nudges, teach-check, tonight |
| `SUPABASE_URL=https://example.supabase.co SUPABASE_PUBLISHABLE_KEY=x npm run build` | Production build with dummy env; catches prerender errors |
| `npx supabase db push --remote` | Applies new migrations to the linked project (**grinder**, `vdkmwqkakmigagytyphz`). Use `--dry-run` first |

**Env vars** are documented line by line in `.env.example`. On Vercel set at least `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `HASH_SALT`, one AI key, `CLAIM_SECRET` (same value as `app_secrets.claim`), `DEMO_EMAIL`, `DEMO_PASSWORD`, `SITE_URL`. The only browser-visible variable is `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

**Demo account:** `supabase/seed/demo.sql` recreates the sample student (subjects, timetable, tasks, a Physics test in 5 days, marks, focus history, past papers). Re-run it before judging; it resets the account. The demo is one-off: "Try the demo" sets a browser-session `gp_demo` cookie, and `src/proxy.ts` signs the demo out (this browser only) when that cookie is gone (browser closed) or the visitor goes to `/`, `/login` or `/signup`, so logging in never lands in the demo. In the demo, `forbidDemo()` (`src/lib/api.ts`) refuses changing the password, renaming it (nickname/avatar/companion name) and deleting the account, so one visitor can't lock everyone out. Logout signs out this browser only (`scope: "local"`), and the proxy skips the session for link prefetches so a burst can never reuse a refresh token (which made Supabase end the session).

---

## 4. Code map

```
src/
  proxy.ts                     redirects protected pages to /login without a session
  app/
    page.tsx                   landing (hero NightDemo, NightStory scroll section, bento demos, parents, footer)
    landing.css landing2.css landing3.css
    (auth)/                    login, signup, forgot, reset-password, setup (timetable + syllabus scan)
    (app)/                     the signed-in app; layout.tsx = shell + nav
      app.css kit.css          design system (.gp-*, canvas kit .g/.c4/.t/.row/.head)
      dashboard/               "Today"
      tonight/ focus/ diary/ work/ schedule/ subjects/ learn/ study/ study/[id]/
      papers/ exam/[id]/ goals/ progress/ play/ friends/ settings/
    family/ family/[id]/       parent & teacher view
    about/                     how the AI works, privacy, credits
    pal/                       mascot showcase
    api/**                     67 JSON routes (see docs/BACKEND.md)
  lib/
    api.ts                     route(), HttpError, parseBody, requireUser/Student/Guardian, rate limits, Profile
    client.ts                  BROWSER: api<T>(), useApi() (shared cache: fresh 60 s, kept in sessionStorage for reloads, wiped on sign-in/out; any write marks it stale), preload(), session keep-alive (one /api/auth/session refresh before a burst, ping every 10 min while visible), reads retry once on a dropped connection/5xx, time limits (20 s reads, 75 s writes), identical in-flight writes are joined (no double saves), a 401 mid-visit goes to log in and back, fmtMin()
    shrink.ts                  BROWSER: photos redrawn to ≤2000 px JPEG before upload, batched under 4.2 MB per request (Vercel caps bodies at 4.5 MB); files over 4 MB get a friendly error
    error-reporter.tsx         BROWSER: uncaught errors, rejections, error pages and >1 s freezes → POST /api/log → Vercel logs ("[client:…]"); max 8 per visit
    supabase/server.ts         server-only Supabase client
    ai/openrouter.ts           provider chain, generateText/generateJson, AI_DISCLAIMER
    ai/guard.ts                withAI(): per-account cache → daily allowance → call → save (cache + Saved by Pal); logs every call to `ai_events` (feature, cached/ok/failed, tokens), read via GET /api/ai/usage
    ai/precheck.ts             rules before AI: parseDiary, tooThin, normalise
    ai/schemas.ts              zod schemas for AI JSON
    persona.ts                 student profile + personal rules + AI brief (loadPersona, personalise)
    game/state.ts              loadGame(): minutes, mastery, next-up (with score parts), missions, bosses, streak
    game/levels.ts companions.ts claim.ts
    tonight.ts tonight-order.ts schedule.ts exam-plan.ts grade-math.ts stats.ts nudges.ts
    teach-check.ts note-match.ts balance.ts curriculum.ts study.ts uploads.ts scan-report.ts guardian-view.ts
    *.check.ts                 rule self-checks (npm run test:rules)
  components/
    gp/                        our components (shell, pal, ui, why-this, next-up, shaped, saved-by-pal, landing-*, …)
    rb/ cult/ magic/           adapted third-party motion components (each file names its source)
supabase/
  migrations/                  22 migrations, applied in order
  seed/demo.sql                the sample student
  functions/sweep-photos       daily photo clean-up (pg_cron, 03:00 UTC)
public/pal/                    mascot SVGs and PNGs
docs/BACKEND.md                every API route
docs/readme/                   animated SVGs used by README.md
```

---

## 5. Screens

| Route | What it does |
|---|---|
| `/` | Landing. Hero demo: **Scan page** sweeps the diary and fills tonight's plan; hovering a plan row highlights its diary line (not once ticked). "From panic scribble to done": pinned horizontal scroll with a drawing progress line (GSAP). Bento of live demos, parents section, footer with animated link underlines |
| `/login` `/signup` `/forgot` `/reset-password` | Auth. Signup picks a role (student / parent / teacher). "Try the demo" signs into the sample student |
| `/setup` | Scan the timetable and (optionally) syllabus; each scan shows what was read and what to check |
| `/dashboard` (Today) | Exam-mode banner, **Shaped for you** rules, **What to study next** (pick + action + runners-up + Why this?), Today's goal (step x of 4), tonight list, pack my bag, week review |
| `/tonight` | One task at a time with timer, recall and breaks; **Why this?** on each item; "Too much tonight?" moves work to a free evening (rules) |
| `/diary` | Photo and/or typed diary → review list (untick, change dates, **Why this?** per item) → add to plan |
| `/work` | All homework: Overdue / Today / Tomorrow / This week; tick done / not done; edit; delete with undo |
| `/schedule` | Week grid of classes, homework and tests; add tests by hand |
| `/subjects` | A card per subject (time vs target, mastery, homework, topics, quiz average) → opens its Study space |
| `/study` · `/study/[id]` | **Study space** per subject: Overview (score history, where marks go, next up, **Saved by Pal**), Papers (upload/link, log attempts with marks and lost topics), Notes (nested, tied to topics/papers), Topics, Revise (spaced recall: day 1/3/7) |
| `/learn` | Practice test (Normal 60 s / Hard 25 s; starts on Hard in exam mode or when strong), flashcards (Make flashcards: from a topic, **a photo** (scan → Pal guesses subject + topic → student confirms → note saved, scan cards become drafts), a note, mistakes, or typed), notes (summarise, make cards), Teach Pal, exam technique |
| `/papers` | Timed past-paper sittings, mistake log by topic, grade from the board's thresholds |
| `/exam/[id]` | Exam plan: topics ranked by rules, day-by-day plan by AI (saved); if the AI fails the ranking and a rule-made first step still show, with Try again |
| `/focus` | Server-timed focus sessions; Pal's study plan for this session (today's plan is reused from the account) |
| `/goals` `/progress` | Goals with rings; charts of minutes and quiz trend, marks with predicted grade and "what if", past-paper scores |
| `/play` `/friends` | Rewards (level, missions, bosses, shop, badges); friends leaderboard by nickname |
| `/settings` | Nickname, level/curriculum, Pal's name and vibe, large text, high contrast, reduce motion, link codes, export, delete account |
| `/family` · `/family/[id]` | Parent/teacher: linked students' totals and charts only |
| `/about` | Where the AI is, how it decides, its limits, credits |

Every page has a loading skeleton, an empty state that says what to do next, and an error banner with the server's message.

---

## 6. How the parts connect

```
Diary ──► tasks/exams ──► Tonight ──► Focus (minutes) ──► Progress ──► Family view
                │                                           ▲
                ▼                                           │
          Practice test ──► wrong answers ──► Study space Topics ──► exam plan
                                                    │
         loadGame().nextUp ◄── mastery, tests, overdue, time ──► "What to study next"
         loadPersona()  ──► rules (exam mode, hard default, …) ──► Today, Study, every AI prompt
         withAI()       ──► Saved by Pal ──► Study space Overview, Focus plan
```

- **Subjects** are the spine: tasks, exams, topics, notes, papers, quizzes, focus sessions and saved AI answers all carry a `subject_id`.
- **Quiz mistakes** write weak topics into the subject's Study space; those drive the exam plan and next-up.
- **Chapters** (`syllabus_topics`, from a syllabus scan or typed) carry progress: % read, minutes (focus/study logs with `topic_id`), mastery (Bayesian Knowledge Tracing over test answers + paper mistakes, chronological, `src/lib/bkt.ts` via `src/lib/chapters.ts`). Exams list their chapters (`topic_ids`). Full map: `docs/CONNECTED.md`. Each upcoming exam gets a rule-made readiness score (`readiness()` in `src/lib/exam-plan.ts`) shown on Exams with a Why this.
- **Focus minutes** feed Progress, missions, the leaderboard and the parent view.

---

## 7. AI

All AI goes through `withAI()` in `src/lib/ai/guard.ts`:

1. **Rules first.** Routes try plain logic before calling it (`parseDiary`, greetings in Ask Pal, Teach Pal marking against the student's own notes, tonight's plan, next-up, flashcards from `term: meaning`).
2. **Per-account cache.** Same feature + same input → the saved answer from `ai_cache` (keyed per user), no call.
3. **Allowance.** `consume_ai_call` enforces `AI_DAILY_LIMIT` per student per day (their own midnight) and `AI_MIN_GAP_SECONDS`. A call that fails is handed back by `refund_ai_call` (once, within 2 minutes).
4. **Personalised.** `personalise(messages, persona.brief)` adds a short, name-free student profile to the system prompt.
5. **Provider chain.** `AI_TEXT_MODELS` / `AI_VISION_MODELS`, at most 3 tries per request.
6. **Saved on the account.** Ask Pal, Teach Pal, study plan and exam plan answers go to `ai_saved` (**Saved by Pal**) with their subject/exam; quizzes, flashcards, summaries and diary items go to their own tables.
7. **Labelled.** Every live answer carries `AI_DISCLAIMER`; rule-made results say "no AI".

| Route | AI used for |
|---|---|
| `diary` | messy lines and photos → items (clear lines parsed by rules) |
| `scan` | timetable / syllabus photos |
| `quiz` | writing questions on the chosen topics |
| `notes/[id]/summarise`, `notes/[id]/flashcards` | summary and cards from the student's notes |
| `notes/scan` | notebook photo → clean note, summary and cards; with no subject given it also picks one of the student's subjects |
| `explain` | Ask Pal |
| `teach` | marking an explanation when notes can't |
| `coach` | session study plan around rule-picked subjects |
| `exams/[id]/plan` | day-by-day plan around rule-ranked topics |

---

## 8. Personal rules (`src/lib/persona.ts`)

`loadPersona(db, profile)` builds facts (grade, level, curriculum, subjects, next test, overdue count, last-5 quiz average, uncovered topics) and turns on rules:

| Key | When | Effect |
|---|---|---|
| `exam_mode` | test ≤ 7 days | Today: banner + next-up first; Learn: Hard default; AI: focus on the test |
| `behind` | ≥ 2 overdue | next-up first; AI short and practical |
| `strong` | ≥ 3 quizzes, avg ≥ 80% | Hard default; harder AI quizzes |
| `struggling` | ≥ 3 quizzes, avg < 50% | stays Normal; AI small steps |
| `young` | Grade ≤ 8 | AI simple words |
| `senior` | O/A/AS Level, IGCSE, SSC, HSC, IB, or Grade ≥ 9 | AI uses exam language |

`GET /api/me/persona` returns the rules for the UI (`ShapedForYou`, `ExamModeBanner`, `usePersona` in `components/gp/shaped.tsx`). The AI brief lists facts only and tells the model not to recite them.

---

## 9. Data model (main tables)

| Area | Tables |
|---|---|
| People | `profiles` (role student/parent/teacher, grade, level, curriculum, display prefs, Pal settings), `guardian_links`, `link_codes`, `friendships` |
| School | `subjects`, `timetable_slots`, `syllabus_topics` (= chapters: `parent_id`, `percent_read`, status Not started/Reading/Done; minutes from view `topic_minutes`), `setup_progress` |
| Work | `diary_entries`, `tasks` (with subtasks), `exams`, `uploads` |
| Learning | `notes` (also Study-space notes), `flashcards`, `quizzes`, `quiz_attempts`, `study_papers` (Study space), `past_papers` |
| Progress | `focus_sessions`, `study_logs`, `assessments` (marks; API `/api/grades`), `goals` + `goal_progress` view |
| Game | `xp_events` ledger, `shop_items`, `inventory`, `purchases`, `achievements`, `streak_freezes_used` |
| AI | `ai_cache` (per user), `ai_usage`, `ai_saved` (Saved by Pal) |
| System | `rate_limits`, `app_secrets` (claim and sweep secrets) |

Migrations are in `supabase/migrations/` and are all applied to grinder. Never edit an applied migration; add a new one.

---

## 10. Security rules

- The browser never sees Supabase or an AI provider: no browser Supabase client, no `NEXT_PUBLIC_SUPABASE_*`, session cookie renamed `gp_session`, generic errors. The client bundle must not contain `supabase` or `openrouter`.
- Every route: `route()` + zod `parseBody` + `requireUser` / `requireStudent` / `requireGuardian`; rate limits on auth and AI.
- RLS on every table. Points, coins and rewards are written only by triggers or `security definer` functions; reward claims are signed (`CLAIM_SECRET`).
- Adults read student data only through `my_students()` / `guardian_student_view()`, which check the link.
- Rate limits read `x-real-ip` first; passwords capped at 72 chars; diary photos deleted after reading plus a daily sweep.

---

## 11. Design system ("Night Desk")

Full spec in [DESIGN.md](DESIGN.md). In short:

- Dark bento tiles on near-black purple. **Mint is the only action colour**; lavender, pink and orange only for solid stat tiles. Hot pink is the landing accent (scanner, progress line).
- Geist for UI, Nunito 900 for the wordmark and big numbers; tabular numbers; ≥ 44 px touch targets.
- Nav: short pill (Today, Tonight, Study, Focus + Menu), centred in the top bar on desktop, floating at the bottom on phones, plus a push-over drawer.
- Motion is purposeful and switched off by `prefers-reduced-motion` and the in-app "Reduce motion" (`html.gp-reduce`).
- **Rejected looks, don't bring back:** CRM-style light dashboard, game UI, light theme, merged top bar, bottom-only nav.
- **Avoid:** eyebrow pills over headlines, arrows on every button, sparkles, glow blobs, gradient text, coloured left-border cards, three identical icon cards, made-up stats.
- **Foundation layer:** `src/app/desk.css` loads last and sets elevation (`--float`), the 4-point scale, type rhythm, OKLCH gradients and the shared pieces below.
- **Shared pieces (Dec 2026 redesign):** `command.tsx` (⌘K palette + `G`-letter shortcuts), `crumbs.tsx`, `empty.tsx` (Pal empty states), `hold.tsx` (hold to confirm, used for Delete account), `pull-refresh.tsx` (Today on phones), `swipe-row.tsx` (My work rows on phones), `select-bar.tsx` (note selection toolbar; `askPal(text)` opens Ask Pal pre-filled via the `gp-ask` event), `Pending` in `ui.tsx` (skeleton lines for AI waits).
- **Public SEO:** `src/app/robots.ts`, `src/app/sitemap.ts` (`/`, `/about`), landing metadata/Open Graph, `SoftwareApplication` + `FAQPage` JSON-LD and an FAQ section.

---

## 12. Testing status

- `npm run check` passes (types, lint, 6 rule self-checks).
- Clicked through on the demo account: landing (scan, hover, scroll section), Today (exam mode, Shaped for you, What to study next), Tonight (Why this?), Learn (Hard default), Study space (Saved by Pal), one live Ask Pal call saved to the account.
- Not yet clicked through end to end in the UI: parent/teacher flow, Study space paper upload + attempt logging (tested through the API).

## Connected workflow (Dec 2026)
Plan: [docs/PLAN.md](docs/PLAN.md); real student problems and personas: [docs/SCENARIOS.md](docs/SCENARIOS.md).
- Navigation = Today + the guide's five parts (My Subjects, My Work, My Learning, My Progress; Ask Pal everywhere). `src/components/gp/shell.tsx`.
- Chapters: subject Study space → Chapters tab (`src/components/gp/chapters.tsx`): scan syllabus (multi-photo `PhotoBatch`), paste, % read slider, Focus link.
- Focus: chapter picker, `?subject=&topic=&task=` presets; after a chapter session a 3-question `QuickCheck` feeds that chapter's mastery.
- Today: "Start here" opens Focus preset; `SetupChecklist` from `/api/setup/progress`.
- Tonight: weakest-chapter revision, "Lighten tonight" (moves) and "I'm overwhelmed" (`?light=1`).
- Learn → Practice test: `WrongAnswers` list with per-subject retest.
- Diary: several pages / class-chat screenshots at once, batches of 6.
- Voice: `MicButton` (`src/components/gp/mic.tsx`) → `/api/transcribe`, appending to the box (nothing is sent until the student saves). In Teach Pal, Notes, Ask Pal, Diary (typed entry), Work quick-add, Today "Type it instead", Tonight recall, Focus (session note and "Tell Pal"), Chapters paste and the Study space note. `icon` renders a mic-only button for single-line boxes.
- Pal's personalities (`src/lib/game/companions.ts`): one mascot, four coaching styles (Streak coach, Calm tutor, Hype coach, Exam guide). Keys stay `kai/mochi/volt/sora` because they're stored in `profiles.companion`; the default name is "Pal".
- Weekly Wrapped (`src/components/gp/review.tsx`): every week turns the slide colours by a golden-angle step and rotates each slide's heading, so no two weeks look or read alike. The persona card and PNG keep their own theme/pattern variants.
- Maths: `MathText` (`src/components/gp/math-text.tsx`, KaTeX) renders $…$, \(…\), \[…\] and bare `\frac{}{}` in quizzes, flashcards, notes, wrong answers and Ask Pal; the splitter is `src/lib/math-split.ts` (self-checked). Every text AI call is told to wrap maths in $…$ (`openrouter.ts`).
- Flashcards: a deck picker (Due today, or any subject · topic) lets students practise a topic now; reviews are scheduled by FSRS-4.5 (`src/lib/fsrs.ts`: stability/difficulty per card, next review at 90% predicted recall). Tonight's order comes from `orderTonight` (`src/lib/tonight.ts`): pressure ranking (minutes owed per day left, priority, exam × (1 − mastery)) with subject interleaving. Algorithms explained in `docs/BACKEND.md`.
- Pal walker (`pal-walker.tsx`) with 130+ tips (`src/lib/pal-tips.ts`); toggle in Settings.

### Demo copies, parent preview, dates (13 Dec)
- "Try the demo" signs in anonymously and calls `start_demo(tz)` (migration `20261227000000_demo_copies.sql`): each visitor gets a private copy with sample data, flashcards and the Nova/Rift/Pixel friends; `cleanup_demo_copies()` (pg_cron, daily) deletes copies older than a day. Falls back to the shared DEMO_EMAIL account if anonymous sign-ins are off. `forbidDemo` locks settings only on the shared account (and passwords on copies).
- "View as parent" (`/parent-view`, account menu, demo strip on Today) uses `my_parent_preview()`, the same `_student_view()` the real parent view uses. The screen lives in `src/app/family/student-view.tsx`.
- The shell syncs the account time zone to the device's, so server "today" matches the pages. Planner on a Saturday shows Sat to Fri.
- `stop_focus` discards sessions under a minute. "Type it instead" reads date words (`src/lib/due-words.ts`); with none it's due today. `parseDiary` keeps hyphens like "q1-8" in titles.
- `MathText` also renders light markdown (bold, italic, code, bullets).
- Plan it (`/api/coach`): no time or a tired note gets a rule-made 10-minute/rest reply (no AI); plans stay within the minutes given. Diary rejects dates that don't exist (`impossibleDate`). Exam plan orders topics with `chaptersToRevise`, the same as Tonight. Streak and leaderboard count study only.
