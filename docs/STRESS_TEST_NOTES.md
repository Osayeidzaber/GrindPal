# Stress-test handoff (Dec 10 2026)

> Superseded by [HANDOFF-master.md](HANDOFF-master.md) — the backend audit and the open items below were completed in the follow-up session.

Status: **partial.** Static review + build only. The live browser pass and the deep backend audit did NOT happen
(all three subagents died with quota error 429). The user wanted to log in themselves and test `/dashboard`.

## Verified green before/after changes
`npx tsc --noEmit`, `npm run lint` (0 warnings), `src/lib/*.check.ts` (6 suites), `npm run build` with dummy Supabase env.

## Fixed in this pass
1. **Login ignored `?next=`** (`src/components/gp/auth-form.tsx`). `proxy.ts` redirects to `/login?next=<path>`, but the form always went to `/dashboard`. Now honours a same-site path (regex-checked, no `/family`, `/api`, `//`). Passed on to Discord too (`/auth/oauth` re-validates).
2. **Ask Pal panel broken on phones** (`app.css`, `.gp-top` ≤720px). `-webkit-backdrop-filter: blur()` is an alias of `backdrop-filter` in Chrome and overrode `backdrop-filter: none`. It made the sticky top bar the containing block for the fixed `.gp-buddy` panel. Removed the blur (background is solid anyway).
3. **Invalid CSS shorthand `font: … inherit`** in `.gp-toast button` and `.gp-stepper button` (whole declaration dropped, so buttons used the browser font). Now uses the Geist stack.
4. **Large-text mode** (`html.gp-large .gp { zoom: 1.15 }`) made every page 15% taller than the viewport, so there was always a scrollbar. Added `min-height: calc(100dvh / 1.15)`.
5. **Top bar wrapped to 2 rows at 721–1180px** (9 nav items + Ask Pal + Settings). Now one row: tighter nav padding, logo wordmark hidden (only when the bar has a `.gp-nav`, so the landing page is unaffected), nav can scroll. **Unverified visually. Check at 800/1024/1180px.**
6. Removed 2 unused `eslint-disable` lines in `src/components/rb/FuseButton.tsx` (via `eslint --fix`).

## Not done / next agent should do
- [ ] Run the app signed in (user's own account, or sign up a test one) and click every page at 375px, 1024px and 1280px. Specifically verify fix 5, and that the More sheet (Vaul portal, `.gp.gp-sheet`) looks right under Large text and High contrast. **Still pending:** the Desktop in-app browser had no visible surface, and signed-in pages need the user's Supabase login (not doing signups on their live project unasked). Structural (a11y-tree) checks pass for `/forgot`, `/login` (forgot link present) and the `/reset-password` → `/login?next=` proxy redirect.
- [x] ~~Backend audit~~ **Done Dec 10 (follow-up session), three parallel audits.** Fixed:
  1. `/api/exams/[id]/plan` embedded `quizzes.questions`, which `authenticated` cannot SELECT → the feature 500s on every attempt-bearing exam. New `quiz_question_meta(p_quiz)` definer RPC (migration `20261214000000`) returns only topic + answer_index; route rewritten.
  2. `/api/tonight?date=` was unvalidated: crashed (500) on junk dates and was interpolated raw into a PostgREST `.or()` filter; also the only student-data reads without `.eq("user_id")`. Both fixed (regex-gated param, user filter added).
  3. Progress-page streak was computed inside the chart window (a 30-day streak displayed as 14) and ignored freezes; now a 365-day lookback over focus∪tasks∪logs plus used freezes, consistent with `/api/game` (no freeze auto-consume, so no side effects).
  4. `use_streak_freeze` compared the user-TZ day to the server `current_date` (freezes silently refused for UTC+ users after local midnight) and could double-spend a freeze under concurrent `/api/game` loads. Redefined in migration `20261214000100` (user-TZ date, atomic spend). Same file: `reward_study_log`'s 120 XP/day cap now keys the user's date, not the server's.
  5. `/api/notes/[id]/flashcards` parsed the body with raw `request.json()`, bypassing `parseBody`'s 100 KB cap → switched to `parseBody`.
  6. Login distinguished `email_not_confirmed` (account-existence oracle) → one uniform 401.
  7. `/auth/confirm` accepted `/\evil.com` as same-site (WHATWG treats `\` as `/`) → rejected.
  8. `HASH_SALT` had a predictable dev fallback → now `required()` (matches the documented setup).
  9. Zero/blank `assessments.max_score` produced Infinity/NaN grade percentages → guarded to 0.
  10. `en-GB hour12:false` renders midnight as 24, so `early_bird` never fired at 00:xx → `% 24`.
  Deliberately NOT changed: `rateLimit` fail-open (documented intent — a DB hiccup shouldn't lock everyone out), uploads chunked-size pre-cap (Next buffers `formData()` before our 5 MB byte check; hardening only), Shell `visits`-counter Back (confirmed intended), tonight clock clamping at 23:59 for >10-block plans (cosmetic).
- [x] ~~No `/reset-password` or forgot-password page exists~~ **Built Dec 10 (follow-up):** `/forgot` (in the (auth) split-screen group, `ForgotForm`) emails via the existing `/api/auth/forgot`; the recovery link's `/auth/confirm?type=recovery&next=/reset-password` lands on the new `/reset-password` page (`ResetForm` → `/api/auth/reset`, then routes by role/onboarding). `/reset-password` added to proxy PROTECTED; `/login` links to `/forgot`; `/login?error=link` (already emitted by confirm) now shows "link didn't work". BACKEND.md's template advice is now accurate.
- [x] ~~`applyPrefs` flash / persistence after logout~~ **Fixed Dec 10:** prefs are cached in `localStorage` under `gp_prefs` by `applyPrefs`; a blocking inline script in `src/app/layout.tsx` replays them before first paint; both logout paths (student Settings, adult FamilyTop) call `clearPrefs()`.
- [x] ~~`Shell` back button `visits` counter~~ Confirmed intended (deep link + Back → Today, avoiding exit-to-external-site). Left as is.
- [ ] Known gaps from `docs/PROJECT.md` still open (Google button, shop/notes/grades UI, tab icon, uncommitted work). Do not commit unless the user asks.

## Rules reminder
Read `AGENTS.md` first: no Supabase in the browser, `route()` + zod + `requireUser/Student` on every API route, dark bento with mint as the only CTA colour, no `new Date()` during render, no setState directly in an effect body. Before handing over: `npx tsc --noEmit`, `npm run lint`, build with dummy `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`.
