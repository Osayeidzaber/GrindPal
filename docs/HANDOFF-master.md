# Master handoff (Dec 10 2026, follow-up session)

Consolidates [HANDOFF-react-bits.md](HANDOFF-react-bits.md) and [STRESS_TEST_NOTES.md](STRESS_TEST_NOTES.md) plus everything done since. **Nothing is committed** (user rule: commit only when asked; never `.env*`). Current branch: `master`, last commit `9053af5`.

## Verification state (all green)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass, 0 warnings |
| `src/lib/*.check.ts` (balance, exam-plan, note-match, nudges, teach-check, tonight) | 6/6 ok |
| `npx next typegen` | done (new routes registered) |
| `npm run build` with dummy `SUPABASE_URL`/`SUPABASE_PUBLISHABLE_KEY`/`HASH_SALT` | pass; `/forgot` and `/reset-password` appear in the route list |

## Completed this session

### Backend audit (the item STRESS_TEST_NOTES listed as "not started") — 3 parallel read-only audits, findings fixed:
1. **Exam plan was dead (crash).** `/api/exams/[id]/plan` embedded `quizzes!inner(subject_id, questions)`, but init.sql deliberately revokes SELECT on `quizzes.questions` → "permission denied" → 500 on any subject exam with ≥1 quiz attempt.
   Fix: new security-definer RPC `quiz_question_meta(p_quiz)` returning ONLY `{answer_index, topic}` per question (owner-checked, never text/options/explanations) — `supabase/migrations/20261214000000_quiz_question_meta.sql`; route rewritten in `src/app/api/exams/[id]/plan/route.ts` (quizzes by subject → attempts by quiz_id → RPC per attempt → tested `wrongByTopic`).
2. **`/api/tonight?date=` unvalidated** (`src/app/api/tonight/route.ts`): junk date → Invalid Date → `.toISOString()` RangeError → 500, and the raw value was interpolated into a PostgREST `.or()` filter. Fix: accept only `/^\d{4}-\d{2}-\d{2}$/`, else profile-TZ today; added the previously missing `.eq("user_id")` on the tasks/exams queries (they were the only student-data reads relying on RLS alone).
3. **Progress streak wrong vs game page** (`src/lib/stats.ts`): computed inside the chart window (a real 30-day streak displayed as 14) and ignored freezes. Fix: 365-day lookback over focus ∪ completed tasks ∪ study_logs ∪ *already-used* freezes (`streak_freezes_used`), one grace day for "today not started". No `use_streak_freeze` call here — progress page no longer has dashboard side effects. `/api/game` remains the place freezes get consumed.
4. **SQL fixes** — `supabase/migrations/20261214000100_streak_log_fixes.sql` (overrides 20261210020000_game.sql):
   - `use_streak_freeze`: compared a user-TZ day against server `current_date` → freezes silently refused for UTC+ users after local midnight (streak shown as kept, freeze never recorded). Now evaluates the day in `profiles.timezone`; also made the check→decrement→record sequence a single atomic INSERT…RETURNING (concurrent `/api/game` loads could double-spend one freeze); UPDATE guarded with `qty > 0`.
   - `reward_study_log`: 120 XP/day cap used the server date while rows carry a user-TZ `studied_on` → cap landed on the wrong day near midnight. Now the user's date.
5. `/api/notes/[id]/flashcards/route.ts`: body was parsed with raw `request.json()`, bypassing `parseBody`'s 100 KB cap → switched to `parseBody` (HttpError import kept — still used for the 404s).
6. `/api/auth/login/route.ts`: `email_not_confirmed` → distinct 403 was an account-existence oracle → one uniform 401 ("…check your inbox for a confirmation link").
7. `/auth/confirm/route.ts`: `next` accepted `/\evil.com` (WHATWG treats `\` as `/` → off-site redirect after OTP verify) → now rejects paths starting with `/` or `\` doubled; siblings (`/auth/oauth`, auth-form) were already safe.
8. `src/lib/env.ts`: `hashSalt` had a predictable `"grindpal-dev-salt"` fallback → now `required("HASH_SALT")`, matching the documented setup.
9. `src/lib/stats.ts` `gradeSummary`: `max_score = 0` (legacy/seed rows) produced Infinity/NaN percentages that poisoned weighted/predicted grades → clamped to 0.
10. `src/lib/game/state.ts`: `hour()` used en-GB `hour12:false`, which renders midnight as 24 → `early_bird` achievement could never fire at 00:xx → `% 24`.

### Audit findings deliberately NOT changed (decisions for the record)
- `rateLimit` fails open when the RPC errors — documented intent (a DB hiccup must not lock everyone out of login).
- Uploads: a chunked (no Content-Length) body >5 MB is buffered by `request.formData()` before the byte/size check — Next.js behaviour; post-check rejects it, so hardening-only.
- `Shell` Back's `visits` counter (deep link → Back goes to Today, not history) — confirmed intended, per the note's own suspicion.
- Tonight's plan clock clamps at 23:59 for very long (>10-block) plans — cosmetic; `totalMinutes` stays right.
- AI cache: verified safe — table PK is `(user_id, key)` with owner-only RLS, so shared keys never cross users.

### Password reset flow (STRESS_TEST_NOTES "not done")
- New `/forgot` page: `src/app/(auth)/forgot/page.tsx` + `src/components/gp/forgot-form.tsx` — email field, POST `/api/auth/forgot`, uniform "check your email" state.
- New `/reset-password` page: `src/app/(auth)/reset-password/page.tsx` + `src/components/gp/reset-form.tsx` — password + confirm, POST `/api/auth/reset`, then `/api/me` to route by role/onboarding (falls back to `/login`).
- `src/proxy.ts`: `/reset-password` added to PROTECTED (signed-out → `/login?next=/reset-password`; auth-form's same-site `next` regex already accepts it).
- `src/components/gp/auth-form.tsx`: "Forgot your password?" link under the password field; `?error=link` message added (confirm route already emitted it).
- BACKEND.md's recovery-email template (`/auth/confirm?...&next=/reset-password`) is now accurate — no doc change needed there.

### Prefs flash + logout persistence (STRESS_TEST_NOTES "not done")
- `src/components/gp/prefs.ts`: `applyPrefs` now mirrors prefs to `localStorage["gp_prefs"]` as `[large_text, high_contrast, reduce_motion]`; new `clearPrefs()` removes classes + storage key.
- `src/app/layout.tsx`: blocking inline script in `<body>` replays the cache before first paint (no more large-text/contrast flash on every load). Keep it in sync with prefs.ts.
- Both logout paths call `clearPrefs()` before navigating: `src/app/(app)/settings/page.tsx` (student) and `src/app/family/top.tsx` (adult).

### Docs
- `docs/PROJECT.md`: full 10-row migrations table (including the 2 new files); React Bits component usage table (from HANDOFF-react-bits) under Design system → "React Bits components"; `/forgot` + `/reset-password` rows in the Pages table; prefs mechanism + boot script in the code map; forgot/reset removed from the "no UI yet" gap list.
- Both source handoff notes updated to mark done vs open.

## Still open

1. **Apply the two new migrations to the live Supabase project** (SQL Editor or `supabase db push`), in order: `20261214000000_quiz_question_meta.sql`, `20261214000100_streak_log_fixes.sql`. Until then the exam plan 500s and the freeze fixes are inactive. A real `.env.local` exists (project `vdkmwqkakmigagytyphz…`) and a `next dev` was already running on :3000 — reuse it, one dev server per folder.
2. **Signed-in visual pass at 375 / 800 / 1024 / 1280px** — could not be done: the Desktop in-app browser had no visible surface, and signing up test accounts on the user's live project wasn't asked for. Covers, from the earlier notes: stress fix 5 (top bar one-row at 721–1180px), More sheet under Large text + High contrast, and react-bits item 2 (CodeSlots width in `.fm-link`, FlipCard drag vs tap in flashcards, SpringCheck rows in Pack my bag vs old `.bag-row` CSS, ScrubField in the Subjects time editor).
   Done browser-side without a viewport (a11y-tree structural checks): `/forgot` renders the form; `/login` shows the forgot link; `/reset-password` redirects correctly when signed out.
3. Restart the production server / redeploy so the dummy-env-verified build is what's served.
4. Pre-existing gaps from PROJECT.md, untouched: Google button flow untested end-to-end, shop/notes/grades UI polish, tab icon still generic, phone wrapper app not started.
5. ElasticSlider + SpotlightCard are themed and unused — optional drop-ins (Goals target / quiz length; Friends / Subjects tiles via `as="article"`). Registry candidates: SwipeRow, WarmTooltip, HoldButton, Counter, SlideCommit.

## Rules reminder (AGENTS.md, unchanged)

No Supabase in the browser; `route()` + zod `parseBody` + `requireUser/Student/Guardian` on every API route; RLS everywhere, point-awarding writes only in triggers/definer functions; ≤2–3 AI calls per request, cached, per-user quota; dark bento with mint as the only CTA colour; no `new Date()` during render; no setState directly in effect bodies; `npx next typegen` after route changes; never commit unless asked, never `.env*`.
