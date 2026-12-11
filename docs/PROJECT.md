# GrindPal: project handbook

Everything built so far, the design decisions behind it, and what's left. API details live in [BACKEND.md](BACKEND.md); working rules for agents live in [../AGENTS.md](../AGENTS.md).

## What it is

GrindPal is a study app for **students**. Parents and teachers can sign up too, but only see a linked student's totals (see "Parent & teacher accounts" below). It answers the GlenTech hackathon brief "Your Smart Study Space".

The core loop:

1. The student comes home and snaps their school diary.
2. AI reads the homework and tests, and shows what it read and what it couldn't.
3. The student confirms, and the items become tasks with real due dates, worked out from their timetable.
4. Tonight's plan is built.
5. They work through it with a focus timer, practice tests and flashcards.
6. Time studied, homework done and mastery are tracked per subject. Friends see totals only.

The tone is formal but fun. A mascot ("Pal") has moods. XP, streaks, missions and a leaderboard exist, but the UI is a calm study app, not a game.

The plan is a website first, then a phone app that wraps the website.

## Stack

- **Framework:** Next.js 16.5.1 (App Router, Turbopack) and React 19.3.
  - This is *not* the Next.js you know. Read `node_modules/next/dist/docs/` before using an API.
  - Middleware is `src/proxy.ts`.
  - Route types come from `npx next typegen` (`LayoutProps<"/">`, `RouteContext`).
- **Database and auth:** Supabase (Postgres, Auth, Storage), used **only on the server**.
- **Validation:** zod 4.
- **Styling:** Tailwind v4, but only the old landing tokens in `globals.css` use it. The app UI is plain CSS in `src/app/(app)/app.css`.
- **Hosting:** Vercel.
- **Repo:** https://github.com/Osayeidzaber/GindPal, branch `master`.
  - Last commit: `9b36650`, the backend.
  - Everything after it (game, friends, frontend, docs) is **uncommitted**.

## Running it

```powershell
npm install
copy .env.example .env.local   # fill in SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, HASH_SALT, one AI key
npm run dev                    # http://localhost:3000
```

- **Database:** apply `supabase/migrations/*.sql` in order, in the Supabase SQL editor or with `supabase db push`.
- **Checks before you hand work over:**
  - `npx tsc --noEmit`
  - `npm run lint`
  - A build with dummy env vars, which shows prerender errors: `$env:SUPABASE_URL="https://example.supabase.co"; $env:SUPABASE_PUBLISHABLE_KEY="x"; npm run build`
- **Dev server:** only one `next dev` can run per folder. If one is already running, reuse it on port 3000.

## Security rules (non-negotiable)

- **The browser never learns we use Supabase.**
  - No Supabase client in the browser and no `NEXT_PUBLIC_SUPABASE_*`.
  - The browser only calls our own `/api/*` routes.
  - The session cookie is renamed to `gp_session`.
  - Errors are generic.
  - Check this after a build: the client bundle must not contain the strings `supabase` or `openrouter`.
- **The only public env var is `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.** It's an ID, not a secret.
- **Every API route:**
  - is wrapped in `route()` (from `src/lib/api.ts`);
  - validates input with zod through `parseBody`;
  - gets the user from `requireUser()` or `requireStudent()`;
  - is rate-limited where it matters.
- **Row Level Security is on for every table.**
  - Writes that award points (the `xp_events` ledger, coins, rewards) happen only in triggers or `security definer` functions, so a student can't award themselves XP.
  - Views use `security_invoker`.
- **AI calls are kept to a minimum.**
  - Repeat inputs are served from a cache.
  - Each user has a daily allowance (`AI_DAILY_LIMIT`) and a minimum gap between calls.
  - Each request makes at most 2–3 model calls, falling through a provider chain (Gemini, then Groq, Cerebras, OpenRouter).
  - Anything that can be done with plain rules is done without AI (tonight's plan, game, leaderboard, next-up suggestions).
- **IP and password handling:**
  - Rate limits read `x-real-ip` first, because `x-forwarded-for` can be spoofed by the client.
  - Passwords are capped at 72 characters (the bcrypt limit).
  - Friend codes come from `gen_random_uuid`.
- **Never commit `.env*` or secrets.** Commit only when the user asks.

## Database (supabase/migrations)

| File | Adds |
|---|---|
| `20261210000000_init.sql` | profiles, subjects, topics, timetable slots, uploads, diary entries, tasks, exams, notes, flashcards, quizzes, grades, goals, focus sessions, AI cache and usage, rate limits |
| `20261210010000_features_security.sql` | security hardening, `goal_progress` view (security_invoker), guide features |
| `20261210020000_game.sql` | profile companion, vibe and equipped items; `subjects.weekly_minutes_target`; study_logs, xp_events (ledger), shop_items, inventory, purchases, streak freezes, achievements; reward triggers; `claim_reward`, `buy_item`, `use_streak_freeze`, `my_coins` |
| `20261210030000_friends.sql` | `friend_code`, friendships, `send_friend_request`, `respond_friend_request`, `remove_friend`, `my_friends`, `friend_leaderboard(p_days)`, `friend_subject_board` |
| `20261211000000_ensure_profile.sql` | `ensure_profile()` — creates the missing `handle_new_user` trigger's row for pre-trigger accounts |
| `20261211010000_restore_grants.sql` | re-grants `authenticated` table access new Supabase projects drop, then re-applies every earlier restriction |
| `20261212000000_focus_note.sql` | `focus_sessions.planned_minutes` / `note` columns + their UPDATE grants |
| `20261213000000_guardian_links.sql` | `profiles.role` (+lock trigger), link codes, `guardian_student_view`, `my_students`, `create_link_code`, `redeem_link_code` |
| `20261214000000_quiz_question_meta.sql` | `quiz_question_meta(p_quiz)`: topic + correct-index per question (exam plan needs it; `questions` stays unselectable) |
| `20261214000100_streak_log_fixes.sql` | audit fixes: `use_streak_freeze` in the user's timezone + atomic spend; `reward_study_log` daily cap keyed to the user's date |
| `20261215000000_reward_caps.sql` | `user_today`/`xp_today` helpers; fixes a runtime bug in `use_streak_freeze`; task XP only on todo→done, capped 400/day; flashcard XP 60/day; students can't delete quiz attempts, quizzes or focus sessions |

**Game rules:**
- The level formula is in `src/lib/game/levels.ts`: level L needs 50×(L−1)×L XP.
- Companions are kai, mochi, volt and sora.
- Vibes are formal, fun and brainrot.
- `src/lib/game/state.ts` (`loadGame`) builds the whole game and study picture: per-subject minutes, homework, mastery, next-up, missions, bosses, achievements and weekly totals.

## Code map

```
src/proxy.ts                 PROTECTED routes → redirect to /login without a session
src/lib/api.ts               route(), HttpError, parseBody, requireUser/Student, rateLimit, clientIp, Profile
src/lib/supabase/            server-only Supabase client
src/lib/ai/                  provider chain, generateJson, timetable/syllabus scan prompts
src/lib/game/                levels, companions, loadGame
src/lib/client.ts            BROWSER: api<T>() fetch wrapper (throws server's message), useApi() hook, fmtMin()
src/components/gp/prefs.ts   display prefs: applies them and caches in gp_prefs (localStorage)
                             — the boot script in src/app/layout.tsx replays the cache before first paint;
                             logout (settings page, family/top.tsx) clears it so /login isn't left zoomed
src/app/api/**               all JSON endpoints (see BACKEND.md)
src/app/auth/{callback,oauth,confirm}  Discord OAuth + email confirm
src/app/page.tsx             public landing page (/)
src/app/landing.css          landing + auth split-screen styles
src/components/gp/hero-stage.tsx   landing interactive diary→plan demo
src/components/gp/landing-demos.tsx landing vibe/week/what-if/timer/flashcard demos
src/components/gp/brand.tsx  shared GrindPal logo + wordmark
src/app/(auth)/              /login, /signup, /setup (split-screen layout)
src/app/(app)/               signed-in app with top nav: dashboard, diary, schedule, subjects, learn, focus, goals, friends
src/app/(app)/app.css        the design system (all .gp-* classes)
src/components/gp/ui.tsx     Segmented, Skeleton, Rows, ErrorNote, Ring, Dot, Bar, PageHead, useSlidingPill
src/components/gp/shell.tsx  app shell: logo · centred pill nav · log out
src/components/gp/auth-form.tsx  login/signup form (email + Discord)
public/pal/*.svg, png/       mascot: icon (logo), grind, focus, done, panic, sleepy, thinking
```

## Pages

| Route | What it does | APIs |
|---|---|---|
| `/` | Landing: interactive hero demo (diary→plan, 3 scenarios), "From bag to bed" with live timer/flashcard demos, Pal vibe picker, week/what-if bento, CTA, footer | none |
| `/login`, `/signup` | Split screen: purple mascot panel on the left, form on the right (Discord + email). `?error=oauth` shows a message | `auth/login`, `auth/signup` |
| `/forgot` | "Forgot your password?" → sends the reset email (uniform reply, no account oracle) | `auth/forgot` |
| `/reset-password` | Reached from the reset email via `/auth/confirm?type=recovery`; new password + confirm, then routes by role/onboarding | `auth/reset`, `me` |
| `/setup` | Step 1: timetable photo. Step 2: syllabus photo (skippable). Each scan shows what was read, what wasn't and why, and what to check, then Retake or Looks right | `uploads`, `scan`, `setup` |
| `/dashboard` | Greeting and the mascot mood (panic if an exam is ≤3 days away, grind if work is left, done otherwise), tonight's plan with optimistic tick-off, exam countdown, streak, week minutes, study time by subject, "Study X next" | `tonight`, `game`, `exams`, `tasks/:id` |
| `/diary` | Photo and/or typed diary, then AI reads it, then an editable review (untick items, change dates), then "Add N to my plan" | `uploads`, `diary`, `tasks` |
| `/schedule` | Monday–Sunday grid: classes from the timetable, homework due and exams on their day | `subjects`, `tasks`, `exams` |
| `/subjects` | Per subject: week minutes vs target, mastery, homework done/open, topics, quiz average; log time studied without the timer | `study`, `study/log` |
| `/learn` | Practice test (normal 60s or hard 25s per question, countdown ring, scored review) + flashcards (flip, Knew it / Forgot, optimistic) | `quiz`, `quiz/:id/submit`, `flashcards` |
| `/focus` | Purple-gradient ring timer (25/5/15), subject pick; the server keeps the time | `focus`, `focus/:id/stop` |
| `/goals` | Active/Done tabs, create, delete (optimistic), progress rings | `goals` |
| `/friends` | Leaderboard (today/week/month), friend code + copy, add by code, requests, friend list with Remove / Cancel, homework by subject | `friends`, `leaderboard` |
| `/play` (nav "Rewards") | Level + XP bar, Pal line, coins/streak/freezes; tabs Missions (claim), Bosses (one per exam, claim), Shop (streak freezes + titles, buy/wear), Badges | `game`, `game/*` |
| `/learn` → Notes tab | Write notes; AI "Summarise" (key points + terms) and "Make flashcards" (drafts you tick, then save). Both cached, both show the AI disclaimer | `notes`, `notes/:id/summarise`, `notes/:id/flashcards`, `flashcards` |
| `/subjects` extras | Add subject; per subject "Edit or delete": rename, colour, target mark %, delete | `subjects`, `subjects/:id` |
| `/schedule` extras | "Tests and exams": add an exam by hand, list upcoming ones (→ exam plan), delete | `exams`, `exams/:id` |
| `/progress` extras | Per-subject "Marks" list with Delete | `grades/:id` |
| `/settings` extras | Nickname, companion, Pal's name, Pal's vibe (formal / fun / brainrot) | `me` |
| Landing + `/login` | "Try the demo": signs into the shared sample student via `/api/auth/demo` (needs `DEMO_EMAIL`/`DEMO_PASSWORD`; account seeded by `supabase/seed/demo.sql`) | `auth/demo` |
| Today | First-visit 3-step tour (`gp/tour.tsx`, remembered in `localStorage.gp_tour_done`); level card → Rewards | – |
| Errors | Dark `not-found.tsx`, `error.tsx`, `global-error.tsx` (`gp/oops.tsx`) | – |

Every page has loading skeletons, an empty state that says what to do next, and an error banner that shows the server's message.

## Design system

### History, so you don't repeat rejected looks

1. **CRM-style light dashboard:** rejected ("like a CRM").
2. **Game UI:** rejected ("don't make it like a game, check other study apps").
3. **Light clean version:** rejected. The user liked only the old dark focus timer.
4. **Dark bento, from references (Fitonist, Learning Sync, colourful study-app mockups):** accepted, and it's the current look.
5. **Navigation:**
   - A merged top bar felt weird, and the user hated "going to the top to go to the next".
   - A bottom bar was "a bad idea".
   - Final: **top**, with the logo on the left, a separate centred pill nav with a sliding white indicator, and log out on the right.

The design canvas (all variants, including the rejected ones) is the claude.ai artifact https://claude.ai/artifact/NxGgF8TEAYV46BbbXJSkmd. Its pages are "Website" (current), "Game version (rejected)" and "Old design".

### Tokens (`.gp` in `src/app/(app)/app.css`, OKLCH)

| Token | Use |
|---|---|
| `--bg` near-black purple | page |
| `--surface` / `--raised` / `--line` | tiles, rows inside tiles, borders |
| `--text` / `--dim` | text / secondary text (kept readable, not faint) |
| `--mint` | **the one CTA colour** (`.gp-primary`, dark text on mint) |
| `--lav`, `--pink`, `--orange` | solid stat tiles only (`.gp-solid`, dark `--ink` text) |
| `--r` 24px, `--pad` 22px | outer radius; inner radius = `calc(var(--r) - 10px)` |

- **Type:**
  - Geist for everything, with tabular numbers across the app.
  - Big numbers use `.gp-big` (weight 650, tight tracking).
  - The wordmark uses Nunito 900 (`--font-nunito`).
  - Headlines use `text-wrap: balance` and paragraphs `pretty`.
- **Motion:**
  - Sliding pill indicators (nav and `Segmented`) can change direction mid-move.
  - Page contents enter one after another (`.gp-in`) and bars grow in.
  - The mascot bobs on the landing and auth pages.
  - All of it is turned off under `prefers-reduced-motion`.
- **Touch targets** are at least 44px (buttons 46px, inputs 46px).

### React Bits components (`src/components/rb/`)

Fetched from `https://reactbits.dev/r/<Name>-TS-TW.json`, all re-themed to the tokens above (mint CTA, pill radius, ≥44px, mint focus rings, `.gp-reduce` honoured, not just the OS media query). Canvas-based ones (StarBorder, SpecularButton) resolve `var(--x)` colours in JS.

| Component | Used in |
|---|---|
| FlipCard | Flashcards (`learn/page.tsx`) |
| SpringCheck | Pack my bag (`bag.tsx`), Teach Pal gap cards (`teach.tsx`), Diary review rows |
| CodeSlots | Parent/teacher link code (`family/page.tsx`) |
| ScrubField | Weekly subject time (`subject-time.tsx`) |
| LatticeLoader | Diary, Setup, Practice test, Teach Pal, Exam plan, Recall quiz, Ask Pal typing |
| StatusMark | Quiz review, Teach checklist, Setup scan report, Tonight list, Exam topic RAG |
| StarBorder | Dashboard CTAs, Tonight "Start" |
| RubberSegment | `Segmented` in `ui.tsx` + signup role picker (`auth-form.tsx`) |
| Heatwave / AnimatedContent / SquishSwitch / FuseButton / BellToggle | Tonight heat, page reveals, Settings toggles, reminder, focus timer |
| ElasticSlider, SpotlightCard | Ready but unused (Goals target / quiz length; Friends / Subjects tiles) |

### Rules from the design videos (follow these)

- **Avoid:**
  - Eyebrow labels and pills above headlines.
  - Arrows on every button, sparkle icons, blurry glow blobs.
  - Cream backgrounds, Instrument Serif, a single italic word in a headline.
  - Coloured left-border cards everywhere (the planner's class chips are the one deliberate exception).
  - Three identical icon cards in a row, made-up stats, "Section 01" numbering.
  - Putting everything in a card, fading sections in on scroll.
- **Do:**
  - Group things with spacing.
  - Write specific headlines ("Your school diary in. Tonight's plan out.").
  - Use one accent colour for actions.
  - Keep icons consistent.
  - Apply inner radius = outer radius − padding.
  - Give text good contrast and align by eye.
  - Show loading states and update optimistically.
  - Avoid layout shift.
  - Use progressive disclosure, for example the new-goal form opens on demand.

### Mascot ("Pal")

- **Logo:** `public/pal/png/icon-256.png`.
- **Moods:** `public/pal/{grind,focus,done,panic,sleepy,thinking}.svg`, used for:
  - **Dashboard:** the mood follows the state, as described in the Pages table.
  - **Focus:** above the timer.
  - **Diary:** the success screen.
  - **Flashcards:** the empty state.
  - **Landing:** the feature tiles.
- `thinking` is a good fit for AI loading states, but isn't used there yet.

## Known gaps / next steps

Updated 11 Dec 2026. The detailed audit is `finding.md` (IDs cited below); the feature map is `docs/FEATURE-AUDIT-2026-12-11.md`.

- [ ] Not committed since `0c87e1a` (commit only when asked; never `.env*`).
- [ ] Set `DEMO_EMAIL` / `DEMO_PASSWORD` on the host, and re-run `supabase/seed/demo.sql` before judging (it resets the shared demo account, XP included).
- [x] Credits: Hugeicons, React Bits, Cult UI and Magic UI in the landing footer and README; each adapted file names its source.
- [x] Built: quiz history (Study → Practice test → Past tests), goal edit (Goals → Edit), mark edit (Progress → Marks → Edit).
- [ ] Not built: syllabus scan UI (deliberate), themes/skins in the shop (hidden: app is dark-only and Pal has no skin art).
- [x] DB (applied): indexes (DB5); AI allowance on the student's own day (DB3); signed reward claims (S3, `20261217000000_signed_claims.sql`: set `CLAIM_SECRET` on the host and the same value in `public.app_secrets`); `GET /api/game` is read-only and the dashboard/Rewards load with `POST /api/game`, which spends freezes and pays achievements (S4); each upload clears that student's photos older than a day (DB2).
- [x] Photo sweep (DB2): edge function `supabase/functions/sweep-photos` (deployed, `--no-verify-jwt`, guarded by `SWEEP_SECRET` = `app_secrets.sweep`) runs daily at 03:00 UTC via pg_cron; clears photos older than a day and files of deleted accounts. Migrations `20261218000000_photo_sweep.sql`, `20261218000100_photo_sweep_grant.sql`.
- [ ] On Vercel, set `CLAIM_SECRET` (same value as `.env.local` / `app_secrets.claim`; without it every reward claim fails), `DEMO_EMAIL`, `DEMO_PASSWORD`. Then redeploy.
- [x] Nav: 721–1180px shows 6 items plus More, so the pill bar no longer scrolls sideways.
- [ ] Not yet clicked through: parent/teacher flow end to end; the new Notes tab, subject edit, exams section and friend removal on a real account.
- [ ] Tab icon is still `src/app/icon.svg`; the phone wrapper app isn't started.

## Added from docs/PLAN.md (Dec 2026)

| Feature | Where | AI? |
|---|---|---|
| Page transitions: directional slide on nav (24px, 150ms out / 220ms in), anchored header, tab crossfade (`Swap`) | `shell.tsx`, `ui.tsx`, `app.css` "Page transitions" | no |
| Tonight Mode: one item at a time, "just 10 minutes", tab-leave note, 2-minute recall saved as a note and shown cold next time, optional 3-question quiz, break, summary | `/tonight`, `src/lib/tonight.ts` | quiz only (opt-in) |
| "Too much tonight?": moves non-urgent tasks to tomorrow (`planned_for`) | `pickToMove` in `src/lib/tonight.ts`, `/api/tonight` | no |
| Exam plan: RAG topics ranked by quiz mistakes + coverage, one cached AI day plan | `/exam/[id]`, `/api/exams/[id]/plan`, `src/lib/exam-plan.ts` | 1 call, cached |
| Dashboard nudges: due tomorrow, deadline crunch, neglected subject | `src/lib/nudges.ts` | no |
| Topic map: tap topics Not yet → Shaky → Solid | `/subjects` | no |
| Ask Pal chat panel in the top bar | `src/components/gp/buddy.tsx` → `/api/explain` | yes |
| Progress: grades, predicted grade with method shown, need-on-next, SVG charts | `/progress` | no |
| Settings: large text, high contrast, reduce motion, homework start time | `/settings`, `src/components/gp/prefs.ts` | no |
| Parent & teacher accounts: role picked at signup; student makes a one-time 8-letter code (24 h) in Settings; adult enters it on `/family`. Adults see linked students' focus time, homework counts, grades + predictions, tests, quiz average via `guardian_student_view()` (checks the link; no table access). Either side can unlink | `/family`, `/family/[id]`, `/api/family`, `/api/link-code`, `/api/guardians`, `20261213000000_guardian_links.sql` | no |
| Cult UI / Magic UI components (adapted, MIT): MorphSurface quick-add homework (dashboard), Popover mark edit (progress), ExpandableScreen goal edit, CutoutCard shop, TextureCard badges, RollingNumber (all `CountUp`), CopyButton (friend + parent codes), TextAnimate page titles, AnimatedList + AvatarCircles (friends) | `src/components/cult/`, `src/components/magic/` | no |
| Homework calendar: bigger dates, count badges, tap a day for full details and tick-off | `src/components/gp/calendar.tsx` | no |
| Weekly Wrapped: story of your week (focus, best day, top subject, homework, quizzes) plus "you vs friends" (points podium, focus face-off). Pops up once on the dashboard Sunday after 5 pm or Monday (`localStorage gp_wrapped_seen`), and opens any time from the dashboard or Progress | `src/components/gp/review.tsx`, `/api/progress`, `/api/leaderboard` | no |
| Signed-in account chip on the dashboard (name, email or "Demo account"; Settings, Log out) | `src/components/gp/account-chip.tsx`, `/api/me` (`demo` flag) | no |
| Demo data | `supabase/seed/demo.sql` (sign up demo@grindpal.test first). Also creates 3 sample friends (Nova, Rift, Pixel) who can't sign in, with this week's activity | – |
| Confirm: `useConfirm()` replaces every `window.confirm` (vaul sheet on phones, native `<dialog>` on desktop, red-outlined destructive button). Popover mark edit and goal edit become sheets on phones (`Sheet`, `usePhone` in `gp/sheet.tsx`) | `gp/confirm.tsx`, `gp/sheet.tsx` | no |
| Haptics: `haptic(kind)` (skipped without `navigator.vibrate` or with reduced motion), used only on calendar homework tick, mission/boss claim, sheet open/close, focus timer end | `gp/haptic.ts` | no |
| Button hover: 1px lift on `.btn`/`.gp-btn`, light sweep on mint primaries; off with reduced motion | end of `kit.css` | no |
| Landing: first-visit preloader (`html[data-intro]`, set by the root boot script, `localStorage.gp_intro`), headline revealed line by line, privacy chip; type scale is display / title / 20px / 14px (demo labels 12px) | `gp/landing-intro.tsx`, `landing2.css` | no |
| 404 game: catch 4 → 0 → 4 sheets to rebuild the page (pointer, touch, ← → / Space) | `gp/pal-catch.tsx` in `gp/oops.tsx` | no |
| Tab bar: icon bounce on tap; hold a tab for shortcuts (deep links `/work#add`, `/learn#test`, `#cards`); left-edge swipe goes back on pages with a Back button | `gp/shell.tsx` | no |

Rule self-checks: `node --experimental-strip-types --no-warnings src/lib/<name>.check.ts` for exam-plan, tonight, nudges.
The (app) layout wraps the Shell in `<Suspense>` because `/exam/[id]` has a request-time param.

## Layout changes (Dec 2026, after phone testing)
- Phone (≤720px): bottom tab bar Today / Diary / Study / Focus / More; More opens Planner, Subjects, Goals, Progress, Friends, Settings. Top keeps logo + Ask Pal. Desktop keeps the top pill nav.
- Log out lives in Settings (the top bar overflowed to two rows at 1366px).
- Subjects cards are compact: minutes + bar, stats and topics inside a "Details" toggle.
- Today: mascot hidden on phones, subject list shows 5 with "Show all".
- Setup is timetable-only; topics are added per subject on Subjects (`POST /api/topics`).
- Fixed: `.gp a` link colour made mint primary buttons unreadable (now `.gp a:not(.gp-btn)`).
