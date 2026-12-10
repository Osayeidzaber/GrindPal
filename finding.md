# GrindPal — audit findings

**Date:** 11 December 2026
**Scope:** whole repository, read-only. Four parallel audits (backend/API, frontend, database/RLS, engineering envelope) plus first-hand verification and a review against the GlenTech Summit I AI Hackathon Segment Guide.
**Status:** findings only. **No code was changed by this audit.**

Reference IDs are stable — cite them when fixing.

---

## Verification performed

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (exit 0) |
| `npm run lint` | **PASS** (exit 0, no warnings) |
| `src/lib/*.check.ts` (6 suites) | **PASS** — `balance`, `exam-plan`, `note-match`, `nudges`, `teach-check`, `tonight` |
| `npm run build` with dummy env | **NOT RUN** — a `next dev` server was live on port 3000; a build would clobber `.next` and break it. Command: `SUPABASE_URL="https://example.supabase.co" SUPABASE_PUBLISHABLE_KEY="x" npm run build` |
| Live browser pass | **NOT RUN** — all frontend findings are static analysis |
| WCAG contrast ratios | **NOT MEASURED** — no computed-style tooling |
| Whether all 9 migrations are applied to the hosted Supabase project | **NOT VERIFIABLE** without DB access |

### Repository scale

| Area | Files | Lines |
|---|---|---|
| `src/components/rb/` (third-party React Bits) | 16 | **6,472** |
| `src/components/gp/` | 28 | 2,883 |
| `src/app/api/` (56 route files, 78 handlers) | 56 | 2,031 |
| `src/lib/` | 29 | 1,830 |
| `supabase/` | 9 migrations + 1 seed | 1,277 |
| CSS (`app.css`, `landing.css`, `globals.css`) | 3 | 979 |
| Pages | 21 | — |
| Test files (`*.test.*` / `*.spec.*`) | **0** | 0 |

---

# 1. Hackathon brief compliance

These are rule violations against the segment guide, not code quality issues. They carry the highest risk because judges are given the rules.

### B1 — CRITICAL — "Use sample data only. Do not collect real names, passwords, or photos."

The guide's **Data and Safety** rule prohibits collecting real passwords and photos. GrindPal's core loop is *snap your school diary* (a photo upload) plus email/password signup. This is a direct conflict.

- Photo collection: `POST /api/uploads` (`src/app/api/uploads/route.ts`), consumed by `/api/scan` and `/api/diary`.
- Password collection: `src/app/api/auth/signup/route.ts:8`, `login/route.ts:5`, `reset/route.ts:4`.
- Mitigations already present: nicknames instead of real names; photos deleted after a successful read (`src/lib/uploads.ts` `discardPhoto`); privacy chip on the landing page.
- Planned remedy never built: `docs/PLAN.md` §3.8 specifies a **"Try the demo"** button into a seeded sample student so judges never type a password or upload a real photo. `supabase/seed/demo.sql` exists; **nothing in `src/` references it** (grep for `demo@grindpal` / `Try the demo` returns zero hits).
- `docs/HANDOFF-claude-session.md:77` still records this rule as unresolved.

### B2 — HIGH — "Credit any code, images or sounds you did not create."

No attribution exists anywhere user-visible or in `README.md`.

- `src/components/rb/` is **6,472 lines of third-party React Bits code**, the largest single code area in the repository — larger than the entire API layer. Installed from the `reactbits.dev` registry via shadcn (`@react-bits/*-TS-TW`). Source is documented internally at `docs/HANDOFF-react-bits.md:6` but not credited.
- `@hugeicons/react` + `@hugeicons/core-free-icons` — third-party icon set, used by `rb/BellToggle.tsx:13`, `rb/FuseButton.tsx:4`, `rb/CodeSlots.tsx:13`, `rb/SpringCheck.tsx:5`.
- `gsap` — used by `rb/AnimatedContent.tsx:4-7`.
- Mascot artwork (`public/pal/*.svg`, `public/pal/png/*`) — provenance not stated anywhere. `docs/PROJECT.md:194` calls companions "original characters" but says nothing about the mascot art's origin or whether it was AI-generated.

### B3 — HIGH — Level 1 requires "Clear instructions so that a new user understands it in under a minute."

This sits inside the 20-point *Works properly and meets Level 1* band, not the bonus levels. No onboarding tour exists. `/setup` is the only guidance surface. `docs/PLAN.md` §3.8 planned a 3-tip first-visit Dashboard tour (snap diary / start tonight / check progress); it was never built.

### B4 — MEDIUM — "Live AI responses must tell users that AI can make mistakes."

`docs/BACKEND.md:126` states live AI replies include a `disclaimer` field and instructs "show it". The field is returned by the API and is rendered on at least the quiz surface (`src/app/(app)/learn/page.tsx:14` types `disclaimer: string`). **Not verified across every AI surface** — diary scan, exam plan, Ask Pal, Teach Pal, coach, note summariser and AI flashcards were not individually confirmed to render it. Any AI screen that omits it is a rule violation and costs points in the 10-point *Honest AI disclosure* band.

### B5 — MEDIUM — "AI-generated study content must be checked by the team for mistakes before it is shown to users."

Applies to pre-made content. The demo account's AI-generated sample content (`supabase/seed/demo.sql`) has never been hand-checked, because demo mode does not exist (B1). Any pre-cached AI content shipped to judges must be reviewed first.

### B6 — LOW — "Teams must disclose their grade levels and technical stack at the start of their presentation."

No document in the repository states the team's grade levels. The technical stack is documented (`docs/PROJECT.md:22-35`) but not in presentation form.

### B7 — INFO — Brief features confirmed present

Recorded so they are not re-flagged as missing: **HARD MODE** (25s vs 60s per question, `docs/BACKEND.md:94`), **FOCUS MODE** logged as progress (server-timed `start_focus`/`stop_focus`), **Level 2 Grade Tracker with predicted grades** (`/api/grades`, rendered at `src/app/(app)/progress/page.tsx:45,52` — the gap `docs/PROJECT.md:211` claims is closed), **Level 3 multiple users** (parent/teacher via `/family`), **charts**, **accessibility options**, **several AI features working together**.

Note on FOCUS MODE: the guide says "Teachers and parents may use this from their access point to see the student's progress." That guardian view is fed by `focus_sessions`, `quiz_attempts` and `quizzes` — the exact tables a student can currently delete (see S2).

---

# 2. Security and data integrity

### S1 — HIGH — Unlimited XP farming through the normal API

`reward_task` (`supabase/migrations/20261210020000_game.sql:121-136`) pays 20–120 XP plus coins per task inserted with `status='done'`, and 5 XP per subtask. It is keyed only by `unique(user_id, source, ref=task_id)` with **no daily cap on the `task` source** — unlike `study_log`, which is capped at 120/day (`game.sql:184`).

`TaskInput` (`src/lib/validators.ts:7-19`) allows `POST /api/tasks` to create up to **50 tasks per call** with `status:"done"`, `est_minutes:600` and `due_date=today` (which triggers the ×1.5 on-time bonus). A student can mint roughly **6,000 XP per request** through the documented API.

Same class, smaller scale: `reward_card` (`game.sql:166-175`) pays 2 XP per flashcard per day with no aggregate daily cap, and flashcards are user-created without limit (`POST /api/flashcards`).

The project's own rule (`AGENTS.md`, `docs/PROJECT.md:66`) is that a student can't award themselves XP. Formally satisfied — the writes are in triggers — but substantively defeated.

### S2 — HIGH — Students can delete the evidence that feeds the guardian view

`supabase/migrations/20261211010000_restore_grants.sql:6` grants `select, insert, update, delete on ALL tables` to `authenticated`, with `alter default privileges` at lines 8-9, then re-revokes only a partial list.

Not re-revoked: **`DELETE` on `quiz_attempts`, `quizzes`, `focus_sessions`, `uploads`, `diary_entries`**. Combined with the init migration's "owner deletes" policies, a student can erase quiz attempts, quizzes and focus sessions — the data behind `goal_progress`, `/api/progress` and `guardian_student_view()`.

XP already awarded survives (unique ref), so there is no double-earn, but guardians and progress charts can be shown a falsified-low history. This directly undermines the brief's FOCUS MODE promise (B7).

### S3 — MEDIUM — `claim_reward` trusts the application to verify conditions

`supabase/migrations/20261210020000_game.sql:194-211`. Any authenticated student reaching PostgREST directly can award themselves up to 12 × 300 XP / 60 coins per rolling day with arbitrary `ref`/`label` for `mission`/`achievement`/`boss`, and insert arbitrary `achievements.key`. Condition verification lives only in `src/app/api/game/missions/claim/route.ts` and `bosses/claim/route.ts`.

Bounded by the caps and by the fact that the browser holds no DB client (`docs/BACKEND.md:19`). This is the one point-awarding path where the database trusts the app.

### S4 — MEDIUM — `GET /api/game` has write side-effects

`src/lib/game/state.ts:134` auto-spends purchased streak freezes (`use_streak_freeze`) and `src/lib/game/state.ts:221` claims achievement rewards. **Merely opening the dashboard silently consumes a student's inventory.** The GET is also non-idempotent. `route()` sets `no-store`, so caching does not mitigate it.

### S5 — MEDIUM — `rateLimit` fails open

`src/lib/api.ts:152-154` — on a database error the rate limiter allows the request through. Documented as a trade-off, but it means a DB blip disables sign-up/login/reset/upload limits.

### S6 — MEDIUM — `HASH_SALT` has a guessable dev fallback with no production warning

`src/lib/env.ts:15` defaults to `"grindpal-dev-salt"`. If `HASH_SALT` is unset in production, rate-limit IP/email hashes become guessable. No startup check or warning exists.

### S7 — LOW — Friends' real user IDs leak to the client

`src/app/api/leaderboard/route.ts:27` — `userId: r.is_me ? "me" : r.user_id`. `docs/BACKEND.md:120` claims "Friends see totals only." A UUID is not sensitive in itself, and every guardian endpoint does check links (no escalation found), but it contradicts the stated posture and enables targeted probing.

### S8 — LOW — `/api/setup` does not validate timezone or `study_start`

`src/app/api/setup/route.ts:28` accepts `z.string().max(60)` for timezone, unlike `/api/me`'s proper IANA validation (`src/app/api/me/route.ts:22-29`). A bad value poisons every later `isoDateInTz` call with a `RangeError` → generic 500, permanently for that user. The same route accepts `study_start` matching `^\d{1,2}:\d{2}$`, so `"99:99"` passes validation and is then rejected by the DB `time` column as a generic 500. **This is on the onboarding path.**

### S9 — LOW — `notes/[id]/flashcards` bypasses `parseBody`

`src/app/api/notes/[id]/flashcards/route.ts:16-18` uses `await request.json()` plus a manual `safeParse`, so the 100 KB `content-length` check in `parseBody` (`src/lib/api.ts:80-81`) does not apply, and the error message is hand-rolled rather than consistent.

Related: the 100 KB check itself trusts only the `content-length` header (`src/lib/api.ts:80`); a chunked request without it skips the check. Bounded in practice by zod caps and `proxyClientMaxBodySize: 6mb`.

### S10 — LOW — Link codes use `random()`, not a CSPRNG

`create_link_code` in `supabase/migrations/20261213000000_guardian_links.sql` generates 8 characters from a 32-letter alphabet using `random()` — about 40 bits of *pseudo*-randomness. Mitigated by `rateLimit('redeem:<uid>', 10/hour)` in `src/app/api/family/route.ts`. Contradicts the project's own stated convention of `gen_random_uuid`-derived codes (`docs/PROJECT.md:76`).

### S11 — LOW — `redeem_link_code` does not enforce the student's adult cap

`create_link_code` enforces a 10-adult limit; `redeem_link_code` does not. A student who created codes before reaching 10 can be linked beyond it.

### S12 — LOW — `ensure_profile()` can silently re-create an adult as a student

`src/lib/api.ts:54` falls back to `ensure_profile()` (migration `20261211000000`), which inserts a profile with default role `'student'`. A parent or teacher account that lost its profile row would be silently recreated as a student.

### S13 — LOW — Body-size and CSRF notes

- `src/proxy.ts:15` rejects cross-site non-GET requests to `/api/*` including requests with **no** Origin header. Strong, but will break legitimate non-browser clients if ever needed.
- Upload loads rely on RLS owner-read (`src/lib/uploads.ts:19`) rather than an explicit `user_id` filter. Safe today, weaker in depth.

### S14 — INFO — Security properties verified as sound

Recorded so they are not re-flagged:

- All 78 `/api` handlers are wrapped in `route()`; every one uses a `require*` guard except pre-auth endpoints, correctly.
- No client-side Supabase. Only `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is read in client code (`src/components/gp/google-button.tsx:16`). No `@supabase/*` import in any `.tsx`. `src/lib/env.ts`, `src/lib/supabase/server.ts`, `src/lib/api.ts` all begin with `import "server-only"`. No service-role key anywhere.
- Built browser bundle contains **zero** occurrences of `supabase`, `openrouter`, `generativelanguage`, `api.groq` (checked against existing `.next/static` artifacts — not a fresh build).
- IDOR protection is consistent: every `:id` route filters `.eq("user_id", user.id)`; FK references checked via `assertOwned` (`src/lib/api.ts:140-146`) in tasks, notes, flashcards, grades, goals, exams, topics, teach, quiz. `start_focus` nulls unowned task/subject in SQL (`features_security.sql:76-77`).
- RLS is enabled on **every** relation. No `using (true)` policy anywhere. Views use `security_invoker`. `rate_limits` and `link_codes` have zero policies plus `revoke all` — intentionally definer-only, correct.
- All 30+ `security definer` functions set `search_path = ''`. Only invoker helpers lack it; `can_read` is schema-qualified at call sites.
- Only `hit_rate_limit` is granted to `anon`, intentionally (`features_security.sql:163`). `award_xp`, `coin_balance`, `are_friends` are revoked from `public, anon, authenticated`.
- Role lock verified: `profiles_lock_role` (`guardian_links.sql:31-40`) blocks role changes for `authenticated`/`anon`, fires BEFORE UPDATE, and no user-reachable insert path exists. `PATCH /api/me` uses `.strict()` zod without `role`.
- Adult→student isolation verified: no RLS policy on any student table references `guardian_links`. Adults read only via `my_students()` (`guardian_links.sql:150`) and `guardian_student_view()` (line 174, returns `null` without a link row). `redeem_link_code` enforces `role in ('parent','teacher')` (line 121), so a student can never be an `adult_id`. The view exposes only aggregates, never notes or task text.
- Link codes verified single-use, 24 h expiry, no self-redeem, no replay — the code is deleted in the same transaction (`guardian_links.sql:130`).
- Quiz anti-cheat verified: `quizzes.questions` is never selectable (`init.sql:255-257`, re-applied `restore_grants.sql:12-13`); only `quiz_questions_public` (strips `answer_index`/`explanation`) and `submit_quiz` expose it.
- Focus anti-cheat verified: `focus_sessions` insert/update revoked; `start_focus`/`stop_focus` use DB `now()`, cap at 4 h, ownership-check links; `minutes` is a generated column.
- `xp_events unique(user_id, source, ref)` prevents double-award. `buy_item` serialises with `pg_advisory_xact_lock(hashtext(uid))` before the balance check (`game.sql:230-233`); price and level come from `shop_items`, never the caller.
- `clientIp` reads `x-real-ip` first, XFF last-hop fallback (`src/lib/api.ts:131-134`). Passwords capped at 72 chars on signup, login and reset.
- AI minimisation holds: cache + per-user daily quota + min gap in `withAI` (`src/lib/ai/guard.ts:23-37`) backed by `consume_ai_call`; hard cap `MAX_CALLS = 3` HTTP calls per request (`src/lib/ai/openrouter.ts:15,102,138`).
- No `new Date()`/`Date.now()` during render on the server side; all date-using pages are `"use client"` and client instances are guarded (see R5).
- Error shapes are consistently `{ error }`; internals only reach `console.error`. No leaks found.
- Storage: bucket private, 8 MB, mime-restricted; policies scoped to `(storage.foldername(name))[1] = auth.uid()::text`.
- `profiles.id → auth.users on delete cascade` gives a full account-deletion cascade at the DB level.
- **The 9th migration, `20261214000000_quiz_question_meta.sql`, was reviewed separately and is clean:** `security definer`, `search_path=''`, owner-checked (`z.user_id = auth.uid()`), exposes only `answer_index` + `topic`, never question text/options/explanations, revoked from `public`/`anon`. Its output is consumed **server-side only** at `src/app/api/exams/[id]/plan/route.ts:45` to rank weak topics and is never returned to the browser. The only `answer_index` reaching the client is in the post-submit review, which is intentional.

---

# 3. Bugs likely to be hit during a live demo

### D1 — HIGH — No `error.tsx`, `not-found.tsx`, `global-error.tsx` or `loading.tsx` anywhere

Confirmed by grep across `src/app`. Any 404 or unhandled server error renders Next's **default light page**, breaking the dark design at the worst possible moment. Compounded by D2 (the document default theme is light).

### D2 — HIGH — The document default theme is light

`src/app/globals.css:4-26` defines a light brand palette (`--color-primary:#5003c0`, `--color-background:#faf8ff`) and `body { background: var(--color-background) }` (lines 34-37). Every `.gp` screen paints over it, but overscroll bounce, route transitions before CSS paints, and the unstyled Next 404/500 (D1) all flash light. Contradicts the dark-only rule in `docs/PROJECT.md:160-218`.

### D3 — HIGH — Two optimistic-update paths never roll back

- **Learn flashcards:** the card is removed locally first (`src/app/(app)/learn/page.tsx:192`); on PATCH failure an error is set but **the card is never restored** — visible data loss until reload.
- **Tonight `lighten()`:** `Promise.all` of PATCHes then `setData` (`src/app/(app)/tonight/page.tsx:37-47`) — partial failure leaves server and client divergent, with no rollback of the PATCHes that succeeded.
- Related, smaller: Focus `countHits` runs a sequential PATCH loop (`src/app/(app)/focus/page.tsx:219-232`); partial failure silently drops later hits.

Correct counterexamples exist in the same codebase and can be used as the pattern: dashboard tick + undo toast (`dashboard/page.tsx:51-74`), subjects RAG (`subjects/page.tsx:38-49`), goals delete (`goals/page.tsx:34-44`), settings save (`settings/page.tsx:31-46`), guardians remove (`guardians.tsx:44-55`). `WeekLoad` mitigates with toast + reload (`week-load.tsx:33-41`).

### D4 — HIGH — `/tonight` is unreachable from navigation

Not in `NAV` (`src/components/gp/shell.tsx:15-25`), not in `TABS` (shell.tsx:35), not in the mobile More sheet (shell.tsx:50). Reachable only via the dashboard hero link (`dashboard/page.tsx:123`), the bag (`bag.tsx:68`) and nudges (`src/lib/nudges.ts:11`). Tonight Mode is the product's namesake flow and the centrepiece of `docs/PLAN.md` §3.1.

### D5 — MEDIUM — Two streak engines that can disagree

`src/lib/stats.ts:99-108` (Progress; grace-day semantics) versus `src/lib/game/state.ts:124-134` (Game; auto-freeze spending). The comment at `stats.ts:89` claims they "never disagree" — they can, until `/api/game` is visited. Progress and the dashboard will show different streak numbers.

### D6 — MEDIUM — Misleading error mapping reports failures as user errors

- Any `claim_reward` DB error becomes `429 "Claim limit reached for today."` (`src/app/api/game/missions/claim/route.ts:24`, `bosses/claim/route.ts:17`).
- Every non-matching DB error in `src/app/api/friends/route.ts:20` becomes `"No one has that code."`
- `src/app/api/grades/[id]/route.ts:18` maps *all* DB errors to `"Check the score is not more than the maximum"`.

### D7 — MEDIUM — Unhandled promise rejection on clipboard copy

`src/app/(app)/friends/page.tsx:91` — `navigator.clipboard.writeText(...).then(...)` with no `.catch`. Clipboard permission denied (Firefox/Safari) throws unhandled. `src/components/gp/guardians.tsx:33-42` has the correct pattern with a catch.

### D8 — MEDIUM — Side-effecting POST inside a render-path effect

`src/app/(app)/exam/[id]/page.tsx:28-37` POSTs `/api/exams/[id]/plan` on mount inside `useEffect`. StrictMode double-invoke double-POSTs. A comment at line 27 acknowledges a server cache, but it is still a mutation on the render path.

### D9 — MEDIUM — Known unresolved defects recorded by the QA session

From `docs/HANDOFF-qa-session.md:38-42`, listed as seen-but-not-fixed:

- `POST /api/tasks` with an empty body returns **201 with nothing created**.
- Validation errors surface **raw zod text** to users, e.g. `"title: Invalid input: expected string…"`.
- Diary AI read takes about **14 seconds**.
- Planner "week of homework" chart looks sparse with few tasks.

Also from the same file (line 23) and `docs/HANDOFF-ui-polish.md`: quiz-with-no-topics fallback, sticky-hover wrapping and the recall-step copy were written but **never verified in a running build**.

### D10 — MEDIUM — Verification gaps recorded by other sessions, still open

- `docs/STRESS_TEST_NOTES.md:18` — the app has never been clicked through signed-in at 375px / 1024px / 1280px. The top-bar single-row fix at 721–1180px is explicitly **"Unverified visually."**
- `docs/STRESS_TEST_NOTES.md:20` — the whole live browser pass and deep backend audit never happened (subagents died on quota 429).
- `docs/HANDOFF-claude-session.md:40` — the parent/teacher flow has **never been tested end to end** (signing up a parent, redeeming a code, the detail page, an unlinked parent being refused).
- `docs/HANDOFF-react-bits.md:26-29` — CodeSlots width, FlipCard drag-vs-tap, SpringCheck rows and ScrubField are all unverified visually.
- `docs/HANDOFF-ui-polish.md:47` — the StatusMark tick was never visually verified, and a test task `"Test: maths sheet"` may still exist in the live database.
- `docs/HANDOFF-claude-session.md:76` — the Week in Review story has never been checked visually.

### D11 — LOW — Unbounded query feeding an N+1 RPC

`src/app/api/exams/[id]/plan/route.ts:42` loads quiz attempts with **no `.limit()`**, then lines 43-48 call `quiz_question_meta` once per attempt inside `Promise.all`. Attempt count per quiz is unbounded (`submit_quiz` allows unlimited retakes, `init.sql:269-293`).

### D12 — LOW — `loadGame` is expensive and over-called

`src/lib/game/state.ts` runs roughly 14 parallel queries including up to **10,000 `xp_events`** (line 22). It is executed by `GET /api/game`, `GET /api/study`, `POST /api/coach`, and **both** claim routes (`missions/claim/route.ts:11`, `bosses/claim/route.ts:11`) — the latter two only to validate a single key.

### D13 — LOW — Repeated diary submissions duplicate rows

`src/app/api/diary/route.ts:136-143` returns the cached AI result but still inserts a new `diary_entries` row on every identical POST, inflating storage. (The "Dear Diary" achievement counts distinct `entry_date` at `state.ts:216`, so it is not exploitable.)

### D14 — LOW — Quiz retakes can farm score trends

`submit_quiz` (`init.sql:269-293`) allows unlimited attempts per quiz. XP pays once (unique ref), but quiz-score trends and `quiz_score` goals can be farmed by retaking until 100%.

### D15 — LOW — Ignored operation results

- `src/app/api/auth/logout/route.ts:6` ignores the `signOut()` error.
- `src/app/api/focus/route.ts:40` fires a second UPDATE for `planned_minutes` without checking the result and without `.eq("user_id")` (RLS saves it).
- `src/app/api/scan/route.ts:49,71,77` ignores upload status-update errors.

### D16 — LOW — Prefs flash on load and persist after logout

`docs/STRESS_TEST_NOTES.md:21` records that `applyPrefs` (`src/components/gp/prefs.ts`) was only called by the Shell after `/api/me` loaded, so large-text/contrast flashed in on every page load and the classes persisted on `<html>` after logout. **The frontend audit found this since fixed** — a pre-paint boot script replays from localStorage (`src/app/layout.tsx:35-39`) and `clearPrefs` runs on logout (`prefs.ts:18-26`). Listed for reconciliation only; the doc is stale.

---

# 4. Database findings

### DB1 — HIGH — Migrations are not idempotent

`create table` / `create policy` / `create trigger` have no `if not exists` or `drop … if exists` guards (`init.sql:24,236`; `game.sql:19`; `guardian_links.sql:39,50`). Re-running any file in the SQL Editor errors halfway. Functions (`create or replace`), the bucket insert (`on conflict do nothing`, `init.sql:323`) and the shop seed (`on conflict`, `game.sql:66`) are safe. Acceptable for `supabase db push`; risky for the documented manual SQL-editor flow (`docs/BACKEND.md:8`).

### DB2 — MEDIUM — Orphaned photos are never cleaned up

`discardPhoto` runs only on scan/diary **success** (`src/app/api/scan/route.ts:73`, `diary/route.ts:82`). The failure path (`scan/route.ts:77`) keeps the file for retry, and an upload that is never scanned leaves a 5 MB object in private storage forever. No cron, edge function or SQL sweep exists. `docs/BACKEND.md:30` claims photos are "deleted right after they're read" — true only on the happy path.

Storage objects also have no FK to `auth.users`, so they survive account deletion even though every table cascades.

### DB3 — MEDIUM — Daily counters mix UTC and user timezone

`ai_usage.day`, `reward_study_log`'s 120/day cap and `reward_card`'s per-day ref all use DB `current_date` (UTC), while missions and streaks use `profiles.timezone` (`src/lib/game/state.ts:17`). `AI_DAILY_LIMIT` therefore resets at UTC midnight — 06:00 local for the target `Asia/Dhaka` user — and drifts in DST zones.

### DB4 — MEDIUM — Seed file drift

`supabase/seed/demo.sql` mostly matches the current schema (all referenced columns exist), but:

- Re-running deletes `tasks` and `focus_sessions` but **not** their already-awarded `xp_events` rows, so the claim "Re-running replaces the demo data" leaves stale XP, coins and level (`xp_events.subject_id` is merely nulled).
- The comment at line 10 says cascading "marks"; the table is `assessments`.
- Never sets `profiles.role` (defaults to `student`, which is fine).
- Contains no demo data for notes, flashcards, quizzes, study_logs or guardian links — so several features would look empty in a demo.

### DB5 — MEDIUM — Missing indexes on hot paths

`friendships(addressee_id)` (every OR-query in `my_friends`, `friend_leaderboard`, `send_friend_request` seq-scans), `purchases(user_id)` (summed on every `my_coins`/`buy_item`), `quiz_attempts(user_id)`, `uploads(user_id)`, `goals(user_id)`, `exams(user_id, exam_date)` (lateral per student in `my_students`), `rate_limits(window_start)` (cleanup delete).

### DB6 — LOW — No `supabase/config.toml` in the repository

The project is CLI-linked (`supabase/.temp/project-ref`) but has no committed config, so `supabase start` / `db reset` will not reproduce the linked project's settings.

### DB7 — LOW — Dead database objects

- `are_friends()` (`20261210030000_friends.sql`) — revoked from all roles, never called by SQL or app code. Unreachable.
- `my_role()` (`20261213000000_guardian_links.sql`) — granted to `authenticated`, never called. The app reads `role` via the `profiles` select at `src/lib/api.ts:47` instead.
- `quizzes.model` column (`init.sql:191`) — never written; `src/app/api/quiz/route.ts:106` omits it.

### DB8 — LOW — Missing defensive CHECK constraints

All writers are `security definer` functions today, so these are depth issues: `purchases.price` has no `check (price > 0)`; `quiz_attempts.score` has no `0 <= score <= total` bound; `ai_usage.count` has no `>= 0`.

### DB9 — LOW — `profiles_lock_role` trigger function lacks `set search_path`

`guardian_links.sql:31-40`. It is an invoker trigger, so risk is low, but it is the only function in the security path that diverges from the project's otherwise-clean convention.

### DB10 — INFO — Absent by design, recorded for completeness

No notification/reminder tables (nudges are computed on the fly in `src/lib/nudges.ts`). No soft delete or audit trail anywhere; tasks are hard-deleted while XP refs survive (documented at `game.sql:277`). No pagination schema support — app code uses ad-hoc `.limit()` (tasks 300, notes 200, flashcards 500, quiz history 50, xp_events 10000). No archival or partitioning of `xp_events`. `rate_limits` and expired `link_codes` use probabilistic cleanup (`hit_rate_limit` 1% sweep at `features_security.sql:158-160`; `create_link_code` expired sweep at `guardian_links.sql:92`) — which works, and is arguably a plus at this scale. `updated_at` triggers exist only on `profiles`, `tasks`, `notes`; `subjects`, `goals`, `flashcards`, `focus_sessions` have no `updated_at` column at all.

### DB11 — INFO — No app-call is missing from the schema

All 23 distinct `.rpc()` names and all 24 distinct `.from()` names resolve to defined objects. No runtime "relation does not exist" crashes were found. Migration dependency order is valid; later redefinitions of `handle_new_user` and `send_friend_request` correctly win. `restore_grants` runs before `guardian_links` creates its tables, but the guardian migration explicitly revokes and re-grants (lines 66-67, 78), resolving the contradiction. No destructive `drop table` / `truncate` anywhere.

---

# 5. Design-system violations

The project's own rules are in `docs/PROJECT.md:160-218` and `AGENTS.md`.

### DS1 — HIGH — Non-mint CTA colours

"Mint is the only CTA colour" is violated on the primary actions:

- `StarBorder theme="light" trailColor="#5003C0"` (purple trail) on both dashboard CTAs (`src/app/(app)/dashboard/page.tsx:123,135`) and the Tonight "Start" CTA (`src/app/(app)/tonight/page.tsx:101`). `theme="light"` is also literally light-themed styling inside the dark bento system.
- `FuseButton fuseColor="#5003C0"` on the Focus end-session CTA (`src/app/(app)/focus/page.tsx:365`); the component default is also purple (`src/components/rb/FuseButton.tsx:63`).
- Landing hero CTA hardcodes `tint="#a6e3d3" textColor="#15101b" lineColor="#ffffff"` (`src/components/gp/landing-fx.tsx:12`); StageHeat uses a purple/pink ramp `["#2a0a5e","#5003C0","#8E1EA2","#c81e78"]` (landing-fx.tsx:22).

### DS2 — MEDIUM — Concentric-radius tokens are self-contradictory

`src/app/(app)/app.css:10-34` defines `--r:20px; --pad:20px; --r-in:12px` with the comment "concentric: --r minus 8px of padding". 20 − 20 = 0, not 12. `docs/PROJECT.md:160-218` claims different values again (`--r 24 / --pad 22 / inner = calc(r−10)`). Three sources, three answers.

`.gp-row` gets `calc(var(--r) - 10px)` at `app.css:60`, then is overridden to `var(--r-in)` at `app.css:264` — the first declaration is dead.

### DS3 — MEDIUM — `.gp-solid` neutralisation is defeated by inline styles

`app.css:262` neutralises `.gp-solid` to surface with `!important`, but exam tiles apply `background: var(--pink)` inline (`src/app/(app)/exam/[id]/page.tsx:60,67`). Inline wins, so solid pink/mint blocks survive contrary to the neutralisation's intent.

### DS4 — MEDIUM — Touch targets below the stated 44px minimum

`docs/PROJECT.md:170` claims all touch targets are ≥44px. Violations: `.gp-nav a` 42px (`app.css:48`), `.gp-seg button` 38 (`app.css:85`), `.gp-stepper button` 38×38 (`app.css:376`), `.wi-weight button` 32 (`app.css:501`), `.tp-chip` 34 (`app.css:448`), `.gp-toast button` 36 (`app.css:293`), `.gp-select-search` 40 (`app.css:242`), `.hc-arrow` / `.hc-today` 38 (`app.css:561-562`), subjects topic buttons `minHeight` 32–34 (`src/app/(app)/subjects/page.tsx:113`).

Compliant: `.gp-btn` 46, `.gp-input` 46, tab bar 52–54, `.hc-cell` 44.

### DS5 — MEDIUM — Hardcoded colours bypassing OKLCH tokens

`SquishSwitch` hexes (`src/app/(app)/settings/page.tsx:64`), `BellToggle` hexes (`src/components/gp/reminder.tsx:36`), `RubberSegment` in `hero-stage.tsx:216-219` and `landing-demos.tsx:14-20`, review modal slides (`src/components/gp/review.tsx:36-48`), friends tile `oklch(...)` literal (`src/app/(app)/friends/page.tsx:56`).

`#fff` literals: `app.css:51,72,497,499,623,628`, `learn/page.tsx:126`, `tonight/page.tsx:67`, `exam/[id]/page.tsx:70`. `.gp-logo-pal #ff2d95` is duplicated in `app.css:45` and `globals.css:40`.

The `Pal` mascot uses its own palette (`#1A1033` / `#98E8DE` / `#D552A3` plus a `#5003C0` body) at `src/components/gp/pal.tsx:8-10,164,191`, diverging from `--ink` / `--mint`. Pal therefore does not respond to `gp-contrast` token changes. Possibly intentional artwork; intent unverifiable.

### DS6 — LOW — Breakpoint inconsistency

Every breakpoint is 720px (`app.css:198,226,247,298,333,339,404,480,533,555,593`) except `src/app/family.css:58`, which uses 760px.

### DS7 — LOW — Unstyled element in markup

`.lp-vibe-line` is used at `src/components/gp/landing-demos.tsx:60` but **has no CSS rule anywhere**.

### DS8 — INFO — Reduced motion is broadly handled correctly

`app.css` has `prefers-reduced-motion` blocks at lines 101, 151, 167-173, 433, 638 plus `gp-reduce` equivalents. All `rb/` components handle it, including `FuseButton` via Tailwind `motion-reduce:` variants (lines 230, 261, 277, 284, 293). Two gaps: `FuseButton`'s WAAPI fuse countdown (`FuseButton.tsx:114-133`) still animates under reduced motion (defensible — it is a functional timer, though its glow/blur is only partly gated), and the Focus `chime()` Web Audio cue (`src/app/(app)/focus/page.tsx:22-36`) has no mute setting and ignores reduce prefs.

---

# 6. Accessibility findings

### A1 — MEDIUM — `WeekReview` modal has no focus trap, no initial focus, no focus restore

`src/components/gp/review.tsx:97` has `role="dialog"` and `aria-modal`, plus Escape/arrow handling (lines 82-86) and scroll lock (88-91) — but focus is never moved into the dialog on open, never trapped, and never restored on close.

### A2 — MEDIUM — Invalid ARIA grid structure in `HomeworkCalendar`

`src/components/gp/calendar.tsx:74,83` declares `role="grid"` with buttons as direct `role="gridcell"` children and **no `role="row"` wrappers** — invalid grid structure. `aria-selected` on a gridcell (line 83) is not valid on that role.

### A3 — LOW — Empty-search message announced as a selectable option

`src/components/gp/select.tsx:127` renders "No match for…" as a `role="option"`, so screen readers announce it as selectable.

### A4 — LOW — Invisible-but-focusable controls

- Diary file input is `opacity:0; width:1; height:1` inside a label (`src/app/(app)/diary/page.tsx:103`) — invisible but focusable.
- Google sign-in renders an invisible iframe button at `opacity:0.001` with a scale hack (`src/components/gp/google-button.tsx:57-65,84-87`) — iframe load can shift layout and keyboard focus lands invisibly.

### A5 — LOW — Native `confirm()` dialogs off the design system

`src/app/family/[id]/page.tsx:25` and `src/components/gp/guardians.tsx:45`. Functional, but inconsistent with the rest of the UI.

### A6 — LOW — Ask Pal scrim has no keyboard equivalent

`src/components/gp/buddy.tsx:54` — the scrim is a click-only `div`; Escape is the only keyboard exit. The panel otherwise handles this correctly (`inert` + Escape + autofocus on open, lines 25-26, 55).

### A7 — INFO — Accessibility properties verified as sound

The prefs pipeline works end to end: `/api/me` → Shell effect (`shell.tsx:76-78`) → `applyPrefs` toggling `gp-large` / `gp-contrast` / `gp-reduce` on `<html>` (`prefs.ts:7-15`), with a pre-paint boot script (`layout.tsx:35-39`) and `clearPrefs` on logout. CSS effects exist for all three (`app.css:171-173,185,193-194`).

`FuseButton` is the accessibility gold standard in the repo: per-phase `inert` (lines 263, 280, 294), focus moves on phase change (156-160), `aria-keyshortcuts="Escape"` (279), sr-only `role="status"` (316-318).

Also correct: error notes use `role="alert"` (`ui.tsx:72`); quiz options use `aria-pressed` (`tonight/page.tsx:371`); charts have `role="img"` + aria-label (`progress/page.tsx:150,175`; `memory.tsx:61`); Pal is `aria-hidden` unless labelled (`pal.tsx:187`); `BrandLogo` uses decorative `alt=""` (`brand.tsx:20-25`).

The mobile bottom tab bar (4 tabs + More, with Settings in the More sheet at `shell.tsx:50`) is implemented consistently across all `(app)` routes via the shared Shell. `/family` sits outside the Shell with its own layout and `robots: noindex` (`src/app/family/layout.tsx:6`) — intentional adult UX.

**Not measured:** numeric WCAG contrast ratios.

---

# 7. React / Next correctness

### R1 — MEDIUM — `useApi` has no `AbortController`

`src/lib/client.ts:18-35`. In-flight requests resolve after unmount. A `live` flag prevents setState-after-unmount, but slow responses can still race on fast navigation — last-write-wins, with no request ordering.

### R2 — LOW — Index-based keys on mutable lists

Diary rows (`src/app/(app)/diary/page.tsx:136`), buddy messages (`buddy.tsx:84-86`), teach list (`src/components/gp/teach.tsx:241`), calendar confetti (`pal.tsx:158`).

The dashboard uses `(taskId ?? examId) + title` (`dashboard/page.tsx:166`) — collision risk if two tasks share a title.

### R3 — LOW — Lint suppressions and stale-closure risk

`src/app/(app)/learn/page.tsx:80-85` (quiz countdown, `eslint-disable exhaustive-deps`, mitigated via a `next()` default param); `src/app/(app)/focus/page.tsx:146-159` (interval effect); `src/components/gp/ui.tsx:9-27` (`useSlidingPill` ResizeObserver).

`document.title` side effects in render-adjacent effects (`tonight/page.tsx:191-202`; `focus/page.tsx:161-166`) work but fight Next's metadata API.

### R4 — LOW — Missing empty states on three surfaces

`docs/PROJECT.md:143` claims every page has loading, empty and error states. Exceptions: `/exam/[id]` has loading + error but no empty state; `/friends` has no skeleton for the friends list (renders `–`); `MemoryForecast` deliberately renders nothing when empty (`src/components/gp/memory.tsx:23`).

### R5 — INFO — `new Date()` / `Date.now()` during render is correctly guarded everywhere

No hydration-mismatch bug found. dashboard:94 (behind `date ?`), schedule:37-47 (behind the skeleton return at 28-35, comment at 27), week-load:23, calendar:35 (behind the line-33 guard), memory:25 (behind the line-23 guard). `progress:179` and the family helpers use deterministic `T12:00:00` parses. Focus keeps `now` in interval-driven state (focus/page.tsx:48).

All app pages are client components by design; server components are limited to layouts. `(app)/layout.tsx:6-12` wraps Shell in `Suspense`, covering `useSearchParams` in `/exam/[id]`; login/signup wrap `AuthForm` in Suspense. No violations found.

---

# 8. Dead and duplicated code

### X1 — LOW — Unused components shipped

- `src/components/rb/ElasticSlider.tsx` (**720 lines**) and `src/components/rb/SpotlightCard.tsx` (**345 lines**) — zero importers, confirmed by grep. `docs/HANDOFF-react-bits.md:22-23` lists them as "ready but unused".
- `SpotlightTile` in `src/components/gp/motion.tsx:34-45` — defined, never imported, and conceptually duplicates `rb/SpotlightCard`.

### X2 — LOW — Dead CSS

`app.css`: `.gp-toast` (lines 292-294, 319 — replaced by sonner `.gp-sonner` at line 428, no `.tsx` usage), `.gp-check` (77, 111-113 — replaced by SpringCheck/StatusMark), `.gp-dash-pal` / `.gp-dash-hello` (227-228), and `.gp-row`'s first radius declaration (line 60, dead due to the override at 264).

`landing.css`: `.lp-btn-ink` (13-14), `.lp-more` (90-93), `.lp-how` (95-97), `.lp-trust` (98-99), `.lp-card-q` (168, 172), `.au-role` (184-186 — replaced by RubberSegment).

Inverse case: `.lp-vibe-line` has markup but no rule (see DS7).

### X3 — LOW — Create Next App scaffolding still shipped

`public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg` — zero references in `src/`, confirmed by grep. A judge inspecting the repo sees default framework assets.

### X4 — LOW — Dead config and unused exports

- `src/proxy.ts:5` lists `/grades` in `PROTECTED` — no page exists and nothing links to it (zero `href="/grades"`). Dead config, not a 404 path.
- `src/proxy.ts:79` matches a nonexistent `logo.svg` in the asset bypass list.
- `hhmm` in `src/lib/validators.ts:4` — nothing imports it. There are **three separate HH:MM validators**: this one, `src/lib/ai/schemas.ts:3`, and an inlined regex at `src/app/api/me/route.ts:17`.
- `rankFor` / `xpForLevel` exported from `src/lib/game/levels.ts` but used only inside that module.
- `src/app/pal/page.tsx` — dev-only mascot gallery, `notFound()` in production (line 7). Intentional, but dead weight in a judged demo. Its production gating reads `NODE_ENV`-style and was **not verified against Vercel preview behaviour**.

### X5 — LOW — Duplicated logic across libs

- Two streak engines (see D5).
- Three `addDays` implementations: `src/lib/tonight.ts:20` (`addDaysIso`), `src/lib/balance.ts:10` (`add`), `src/lib/schedule.ts:17` (`addDays`).
- Two spotlight implementations (`gp/motion.tsx` vs `rb/SpotlightCard.tsx`).
- Two coexisting switch styles (native-ish `.gp-seg` vs RubberSegment / SquishSwitch / BellToggle).

### X6 — LOW — Type holes via casts

No literal `any` found, but `as unknown as` on Supabase joined rows is pervasive: `src/lib/stats.ts:75`, `src/lib/game/state.ts:44`, `src/app/api/tonight/route.ts:48`, `src/app/api/coach/route.ts:26`, `src/app/api/exams/[id]/plan/route.ts:46-47`.

### X7 — LOW — Unvalidated partial patches rely on DB constraints

`grades/[id]` PATCH allows `{score}` alone to exceed `max_score` at the zod layer (caught by the DB check at `features_security.sql:53`); `tasks/[id]` allows `due_date` without re-checking against exams. Acceptable, but the resulting 400 messages are guesses.

### X8 — INFO — Clean

No `TODO` / `FIXME` / placeholder comments anywhere in `src/` (grep clean). No stub endpoints — every route returns real data.

---

# 9. Missing capabilities

### M1 — Backend features with no UI at all

Confirmed by grepping every `.tsx` in `src/app` and `src/components` for callers:

- **The entire game economy:** `/api/game/shop`, `/api/game/equip`, `/api/game/missions/claim`, `/api/game/bosses/claim`. The frontend only *reads* `/api/game` for display (`dashboard/page.tsx:33`). There is **no shop, no equip, no mission-claim and no boss-claim UI anywhere** — so `/api/game` renders coins and rewards the user can never spend.
- **`/api/notes/[id]/summarise`** — an AI summariser with caching, zero frontend callers.
- **Notes have no management page.** Only Tonight's Recall step reads/writes them.

### M2 — Settings surface is far smaller than the API

`src/app/(app)/settings/page.tsx` exposes only display toggles, `study_start`, reminders, guardians and logout. `PATCH /api/me` supports `nickname`, `companion`, `companion_name`, `vibe`, `timezone` and `theme` (`docs/PROJECT.md:240`, `docs/BACKEND.md:65`) — **none of which the UI exposes**. Companion and vibe selection is a documented personalisation feature (Level 2) with no way to change it after signup.

### M3 — No account deletion or data export

No `DELETE /api/me`, no export endpoint. Deletion requires the Supabase dashboard or a service role, and no service key exists in the code. Storage objects would survive even an auth-side delete (no FK). Judges commonly ask about this, and it is a privacy-rule adjacent concern given B1.

### M4 — No resend-verification or change-email endpoint

`src/app/api/auth/login/route.ts:15` handles `email_not_confirmed`, and `/auth/confirm` accepts the types, but there is no way to resend the confirmation email. A judge whose email doesn't arrive is stuck.

### M5 — No exam editing

Only `DELETE /api/exams/:id`. A wrong exam date means delete and retype everything.

### M6 — Diary history is write-only

`POST /api/diary` inserts `diary_entries` but there is no `GET`. Past entries are unreachable (used only indirectly by the game streak's `diaryDays`).

### M7 — No pagination

Fixed `.limit()` caps everywhere: tasks 300, notes 200, flashcards 500, quiz history 50, **xp_events 10,000** (`src/lib/game/state.ts:22`). No cursors or offsets. `loadGame` will degrade as data grows.

### M8 — No observability

Only `console.error` with ad-hoc tags (`[api]`, `[db]`, `[ai]`). No request IDs, no error tracking, no metrics, no health-check endpoint. `docs/BACKEND.md:23` says details go "only in server logs" with no log-aggregation story.

### M9 — Notifications are open-tab only

`useHomeworkReminder` is a `setTimeout` until `study_start` (`src/components/gp/reminder.tsx:43-53`). No service worker, no push. Nothing fires when the tab is closed. `docs/PLAN.md` §3.3 scoped browser reminders as deliberate; push was deferred to the phone app.

### M10 — No PWA or phone-wrapper scaffolding

`docs/PROJECT.md:20` states the plan is "a website first, then a phone app that wraps the website". There is no `manifest.json`, no service worker, no `apple-touch-icon`, and no Capacitor/Expo/React-Native config or dependency. The assets that would seed it exist (`public/pal/png/app-icon-1024.png`, the 256/512 moods, `src/app/icon.svg`). Note the CSP `connect-src 'self'` would need review under a `capacitor://` origin.

### M11 — No SEO / OG metadata

`src/app/layout.tsx:22-25` has only title and description. No `metadataBase`, no OG image, no Twitter cards.

### M12 — Teacher role is not differentiated from parent

Both get an identical `guardian_student_view`. `viewer.role` is returned but nothing teacher-specific exists (no multi-student class view). The brief's Level 3 example is "a student view and a teacher or parent view", which is satisfied; this is an observation, not a gap.

---

# 10. Documentation accuracy

`docs/PROJECT.md` and `docs/BACKEND.md` are the two documents `AGENTS.md` tells every contributor to read first. Both contain claims contradicted by the shipped code.

### DOC1 — HIGH — `BACKEND.md` setup instructions would produce a broken database

`docs/BACKEND.md:8-9` says to run "**the four files** in `supabase/migrations/` in name order (init → features_security → game → friends)". There are **nine** migration files. A fresh setup following the docs skips `ensure_profile`, `restore_grants`, `focus_note`, `guardian_links` and `quiz_question_meta` — reproducing the exact `"Profile not found."` login failure already recorded at `docs/HANDOFF-qa-session.md:9` and `docs/HANDOFF-ui-polish.md:15`, and breaking `/api/family`, `/api/link-code` and `/api/guardians` (their RPCs would not exist).

`docs/PROJECT.md:81-86`'s migration table also lists only four, though line 232 mentions the guardian file.

### DOC2 — HIGH — "Student-only app" is contradicted by the shipped product

- `docs/PROJECT.md:7` — "a study app for **students only**, with no parent or teacher logins".
- `docs/BACKEND.md:4` — "**Student-only app.**"
- `docs/PLAN.md:26` — "We skip this on purpose: the app is students only."

All three are contradicted by `AGENTS.md`, the shipped three-role system (`src/proxy.ts:66-72`, `/api/family`, `/api/guardians`, `/api/link-code`, migration `20261213000000_guardian_links.sql`) — **and by `docs/PROJECT.md`'s own line 232**, which documents parent and teacher accounts. The document contradicts itself.

### DOC3 — MEDIUM — Stale "Known gaps" list in `PROJECT.md`

`docs/PROJECT.md:203-217` lists as open several things that are now done:

- Line 207 — "The Google sign-in button isn't on the login page yet." It is: `src/components/gp/auth-form.tsx:6,87` imports and renders `<GoogleButton/>`.
- Line 213 — forgot/reset password listed as having "no UI yet". Both exist: `src/app/(auth)/forgot/`, `src/app/(auth)/reset-password/`, `src/components/gp/{forgot-form,reset-form}.tsx` (untracked).
- Line 214 — "`/exam`, `/grades`, `/progress` and `/settings` … don't have pages yet." `exam/[id]`, `progress` and `settings` all exist. Only `/grades` remains page-less (and is dead config, X4).
- Line 215 — "The browser tab icon is still `src/app/icon.svg`. Swap it for the mascot." `src/app/icon.svg` **is** the mascot now (purple Pal face SVG).
- Line 211 — `/api/grades` and `/api/progress` listed as UI-less; both are used (`progress/page.tsx:45,52`).
- Line 210 — `/api/explain` listed as UI-less, while line 229 of the same file documents Ask Pal → `/api/explain` (`src/components/gp/buddy.tsx`). Internal contradiction.

Still genuinely open from that list: shop/equip/missions/bosses UI (M1), notes/summarise UI (M1), the uncommitted work, and the phone app.

### DOC4 — MEDIUM — Stale git state claims

`docs/PROJECT.md:33-34` ("Last commit: `9b36650` … Everything after it is **uncommitted**") and line 205 ("**Nothing** since `9b36650` is committed"). HEAD is `9053af5`, three commits past `9b36650`. There *is* still a large uncommitted delta (see ENV1), just not "everything".

### DOC5 — MEDIUM — Undocumented API surface

Routes that exist in code but appear nowhere in `docs/BACKEND.md`:

- `POST /api/coach` — AI study-plan feature
- `POST /api/teach` — Feynman "Teach Pal", rules + AI modes
- `POST /api/exams/:id/plan` — AI revision plan
- `POST /api/link-code`
- `GET /api/guardians`, `DELETE /api/guardians/:id`
- `GET/POST /api/family`, `GET /api/family/:id` — **the entire parent/teacher surface is undocumented**
- `POST /api/topics` (doc lists only PATCH/DELETE `/api/topics/:id`)
- `DELETE /api/flashcards/:id` (doc lists only PATCH)
- `PATCH /api/focus/:id` (doc lists only GET/POST `/api/focus` and `/stop`)
- `GET /auth/confirm` — referenced in the email-template setup steps but absent from the route table
- The Google-signin rate limit of 20/15 min/IP (`src/app/api/auth/google/route.ts:18`) is missing from the documented rate-limit list (`docs/BACKEND.md:28-29`)

Conversely, **no route documented in `BACKEND.md` is missing from the code** — the drift is one-directional.

### DOC6 — MEDIUM — Other `BACKEND.md` inaccuracies

- Line 4 — the provider chain is described as "Gemini first, Groq fallback, OpenRouter free pool last"; the actual default chain includes **Cerebras** (`src/lib/env.ts:34-35`).
- Line 48 — signup body documented as `{ email, password, nickname, grade? }`; the code also accepts `role: student|parent|teacher` (`src/app/api/auth/signup/route.ts:11`).
- Line 53 — Google login documented as returning `{ profile, next }` with "`/setup` on first login"; the code returns `/dashboard` for any onboarded user **including parents and teachers** (`src/app/api/auth/google/route.ts:28`). An adult signing in via Google is sent to `/dashboard` and then bounced by the proxy. It works, but not as documented.

### DOC7 — MEDIUM — `PROJECT.md` Pages table is stale

`docs/PROJECT.md:127-141` omits `/tonight`, `/exam/[id]`, `/progress`, `/settings`, `/family`, `/family/[id]`, `/forgot` and `/reset-password`, and mis-describes `/schedule`.

### DOC8 — LOW — Tailwind usage claim is wrong

`docs/PROJECT.md:30` says Tailwind is used "only [for] the old landing tokens in `globals.css`". In fact the React Bits components are the `-TS-TW` (Tailwind) variants and carry heavy utility classNames — `BellToggle.tsx` (11), `FuseButton.tsx` (10), `CodeSlots.tsx` (10), `LatticeLoader.tsx` (9), `SpringCheck.tsx` (9). **Tailwind is load-bearing for `src/components/rb/**`**, not legacy.

### DOC9 — LOW — Self-check list is incomplete

`docs/PROJECT.md:235` names 3 checks (exam-plan, tonight, nudges). There are **6** — also `balance`, `note-match`, `teach-check`.

### DOC10 — LOW — Repo URL typo

`docs/PROJECT.md:32` says `github.com/Osayeidzaber/GindPal`. The actual remote is `github.com/Osayeidzaber/GrindPal`.

### DOC11 — LOW — `.claude/launch.json` described three different ways

`docs/PROJECT.md:217` says it "has an unused `web-3100` entry". `docs/HANDOFF-ui-polish.md:8` says it has `grindpal-prod: LOCAL_HTTP=1 npm start -p 3001`. The actual file has **neither** — one `grindpal` dev entry on port 3000. All three disagree. `docs/HANDOFF-claude-session.md:78` also asks for the file to be deleted as stray.

### DOC12 — LOW — Windows-only setup instructions in a macOS-worked repo

`docs/PROJECT.md:48` gives the dummy-env build command in PowerShell syntax (`$env:SUPABASE_URL="…"; …`). The repository is being worked on macOS (darwin/arm64).

### DOC13 — LOW — Doc-vs-doc contradictions

`docs/PLAN.md` is explicitly frozen ("Status: **plan only**", line 3) yet describes built features as unbuilt and repeats the students-only claim. `docs/REDESIGN.md:47-48` says security notes are "Not checked yet" while the QA and stress-test docs report them checked. The four `HANDOFF-*.md` files overlap heavily and each snapshots a different hour of the same day — accurate as journals, misleading as a statement of current state.

### DOC14 — HIGH — `README.md` is untouched Create Next App boilerplate

`README.md:1-37` contains zero project information: no description, no screenshots, no demo link, no setup pointer, no stack. It is the first thing a judge or contributor sees, and it currently says nothing about GrindPal.

### DOC15 — LOW — Missing documents

No `LICENSE` (see ENV4), no `CONTRIBUTING`, no architecture or data-flow diagram (the code map at `docs/PROJECT.md:96-114` is text-only), no API auth example showing the `gp_session` cookie in a real request, no demo script or talking points for the 10-point *Demo and explanation* rubric band, and no consolidated known-limitations page (the limitations are scattered across four handoff docs).

---

# 11. Engineering envelope

### ENV1 — HIGH — 51 dirty working-tree entries, including an untracked migration

`git status --short` shows 36 modified files (all `src/app/(app)/*` pages, `src/components/gp/*`, `src/components/rb/*`, `src/proxy.ts`, the CSS files) and 15 untracked, including whole features: `src/app/(auth)/forgot/`, `src/app/(auth)/reset-password/`, `src/components/gp/{brand,forgot-form,hero-stage,landing-demos,reset-form}.tsx`, six new `src/components/rb/*` components, `docs/HANDOFF-react-bits.md`, `docs/STRESS_TEST_NOTES.md` — and critically **`supabase/migrations/20261214000000_quiz_question_meta.sql`**, an untracked DB migration that can silently diverge from any deployed database.

History is 6 commits on `master`. The largest tracked file is `package-lock.json` (252 KB); the only binaries are the mascot PNGs (max 84 KB), which are legitimate assets.

### ENV2 — HIGH — No tests and no CI

- **No test framework.** No jest/vitest/playwright/cypress config, no `*.test.*` or `*.spec.*` files, no `test` script (`package.json:5-10` has only dev/build/start/lint).
- **No CI.** No `.github/` directory at all.
- **No pre-commit hooks.** `.git/hooks` contains only samples; no husky or lint-staged.
- The six `*.check.ts` suites exist and pass, but are run manually via `node --experimental-strip-types`. `tsconfig.json:33` **excludes `src/**/*.check.ts`**, so `npx tsc --noEmit` never type-checks the checks themselves. They are effectively invisible tests that gate nothing.

Coverage gaps in the checks themselves: `tonight.check.ts` does not cover slot times, task ranking or the route; `exam-plan.check.ts` does not cover day-plan spacing or the cached AI call; `note-match.check.ts` does not cover adversarial/ReDoS inputs. And there is **no check at all** for `schedule.ts`, `stats.ts`, `grade-math.ts` (div-by-zero explicitly called out as un-audited at `docs/STRESS_TEST_NOTES.md:19`), `game/levels.ts`, `game/state.ts`, or `src/lib/ai/guard.ts` — the last being the "honest AI" judging criterion.

### ENV3 — MEDIUM — No boot-time environment validation

`src/lib/env.ts`'s `required()` throws lazily per call, and `src/proxy.ts:34` silently passes through when Supabase is unconfigured. A misconfigured Vercel deploy fails **per request**, not at boot. zod is already a dependency.

`.env.example` is otherwise complete against the code: every variable read by `env.ts` (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `HASH_SALT`, the six AI provider keys, `AI_TEXT_MODELS`, `AI_VISION_MODELS`, `AI_DAILY_LIMIT`, `AI_MIN_GAP_SECONDS`, `SITE_URL` with `VERCEL_URL` fallback) is present, as is `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Nothing in `.env.example` is unread. The only undocumented variable is `LOCAL_HTTP` (`next.config.ts:6`), which is dev-only.

### ENV4 — MEDIUM — No LICENSE

None in the repository. Default copyright blocks reuse, and the brief's *Tools and Credit* rule implies a clear licensing posture.

### ENV5 — MEDIUM — Security headers are baked at build time

All eight claimed headers in `docs/BACKEND.md:31` are present and correct in `next.config.ts`: CSP with `connect-src 'self'` plus `https://accounts.google.com/gsi/` (line 17, full CSP 11-25, including `frame-ancestors 'none'` and `object-src 'none'`), HSTS max-age 2y + includeSubDomains (33-35), X-Frame-Options DENY (29), nosniff (30), Referrer-Policy `strict-origin-when-cross-origin` (31), Permissions-Policy (32), `poweredByHeader: false` (40), plus COOP same-origin (36) which exceeds the claim. Applied to all routes via `headers()` (56-58).

**The risk:** HSTS and `upgrade-insecure-requests` are emitted only when prod and `LOCAL_HTTP != "1"`. If `LOCAL_HTTP=1` ever leaks into the Vercel build environment, both **silently vanish from production**. The doc also omits the Google GSI allowlist from its CSP description.

### ENV6 — LOW — No `typecheck` script

The documented check `npx tsc --noEmit` (`AGENTS.md:38`, `docs/PROJECT.md:46`) works via the `typescript` devDependency but is not a first-class npm script, unlike `lint`.

### ENV7 — LOW — `.gitignore` relies on machine-local excludes

`.gitignore:1-43` correctly covers `.env*` with `!.env.example` (34-35), `/.next/` (17), `*.tsbuildinfo` (41), `next-env.d.ts` (42), `supabase/.temp/` (43), `.vercel` (38), `/coverage` (14). Verified via `git check-ignore`: `tsconfig.tsbuildinfo` and `next-env.d.ts` are ignored and **not tracked** (`tsconfig.tsbuildinfo` is 230 KB because `tsconfig.json:15` sets `"incremental": true` — normal).

But `.git/info/exclude:8-13` hides `.impeccable/hook.cache.json`, `hook.pending.json` and `config.local.json`. **Machine-local excludes are invisible to other clones** — those patterns belong in `.gitignore`. `.impeccable/critique/` self-ignores via a nested `.gitignore`, and `.impeccable/live/` escapes tracking only because git skips empty directories. Fragile.

### ENV8 — LOW — Duplicate animation stacks and a heavyweight icon dependency

- `gsap` (~70 KB gz plus ScrollTrigger) and `motion` both ship to the client, with gsap serving **exactly one** landing component (`rb/AnimatedContent.tsx:4-7`).
- `@hugeicons/react` + `@hugeicons/core-free-icons` — two packages, originally used by one component; now four `rb/` components.
- `supabase ^3.5.0` as a devDependency is a several-hundred-MB binary download on every `npm install`.

Version policy is mixed: framework, eslint-config and tailwind are pinned exactly; everything else is caret-floating (`zod ^4.6.7`, `eslint ^10`). Mitigated by the tracked lockfile (v3, contains `motion ^15.0.2` as the ui-polish handoff requires), but `npm install` at judging time may pull newer minors than were tested.

**No missing dependencies** — every external import in `src/` resolves to a declared dependency, so a fresh `npm install` should build.

### ENV9 — LOW — No Vercel configuration

No `vercel.json`. Fine for a plain Next deploy, but nothing pins the build command, Node version or regions. `SITE_URL`'s fallback to `VERCEL_URL` (`env.ts:59`) does mean preview deploys work for email links.

Migrations are applied manually via the SQL Editor or `supabase db push` (`docs/BACKEND.md:8-9`); there is no deploy-time migration step, and one migration is untracked (ENV1) — the highest deploy-drift risk in the repository.

### ENV10 — INFO — `.impeccable/` and `.claude/`

`.impeccable/` is config for a design-critique lint/hook tool. `.impeccable/config.json:1-17` suppresses an `ai-color-palette` rule for a `logo-concepts.html` file that does not exist in the repository. `.impeccable/critique/` holds two dated design-review snapshots of `src/app/page.tsx`. `.claude/launch.json` (tracked, 1 line) runs `npm run dev` on port 3000 — see DOC11 for the three conflicting descriptions of it.

### ENV11 — INFO — No secrets in tracked files

`git grep` for JWT-shaped strings (`eyJ…`), `sk-…`, `sb_secret`, `service_role`, and hardcoded api-key/password assignments across all 212 tracked files returned only a lockfile integrity hash. The only `supabase.co` strings tracked are the placeholder at `.env.example:5` and a dummy-URL example at `docs/PROJECT.md:48`. `.env.local` exists on disk with real values (Supabase URL, six AI keys, `HASH_SALT`) and is correctly ignored.

---

# 12. Test data left in the live database

### T1 — LOW

`docs/HANDOFF-ui-polish.md:51` and `docs/HANDOFF-qa-session.md:8` record that the live Supabase project ("grinder") holds a test student account with 3 subjects, tasks, a goal, a flashcard, quizzes and focus sessions — and specifically a task named **`"Test: maths sheet"`** created to verify the StatusMark tick, which was to be checked and then deleted (`HANDOFF-ui-polish.md:47`). Whether it was deleted is unverified. The account password is not in the repository.

If judges are pointed at the live project rather than a demo account (see B1), they may see this test data.

---

# Appendix — findings count by severity

| Severity | Count | IDs |
|---|---|---|
| CRITICAL | 1 | B1 |
| HIGH | 14 | B2, B3, S1, S2, D1, D2, D3, D4, DS1, DOC1, DOC2, DOC14, ENV1, ENV2 |
| MEDIUM | 22 | B4, B5, S3, S4, S5, S6, D5, D6, D7, D8, D9, D10, DB1, DB2, DB3, DB4, DB5, DS2, DS3, DS4, DS5, A1, A2, R1, M2–M8 grouping, DOC3–DOC7, ENV3, ENV4, ENV5 |
| LOW | ~40 | remaining IDs |
| INFO (verified sound) | 8 | B7, S14, DB10, DB11, DS8, A7, R5, X8, ENV10, ENV11 |

*Counts are approximate for MEDIUM and LOW because several IDs bundle multiple related instances.*

---

**No files were modified during this audit.** The only writes were this document.
