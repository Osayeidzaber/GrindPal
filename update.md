# GrindPal Update (15 Dec 2026)

Summary of everything changed, fixed, added, and pushed in this release.

---

## 1. Auth, Session Stability & Custom Emails (Resend)

- **Fixed 5-minute session drops & demo copy resets:**
  - `/api/auth/session` now proactively calls `refreshSession()` when within 15 minutes of JWT expiry (or `?refresh=1`) instead of a no-op `getClaims()`.
  - `src/lib/client.ts` separates `lastRefresh` from ordinary API responses, pings every 4 minutes while visible, and retries once after a serialized refresh on `401` before redirecting to `/login`.
  - `src/proxy.ts` no longer ends a demo session on `/`; `/api/auth/demo` sets `Max-Age=86400` on `gp_demo` and reuses an active anonymous demo copy so earlier work isn't lost.
- **Resend email integration (`grindpal@zaber.tech`, zero new dependencies):**
  - Added `src/lib/email.ts` with dark Night Desk HTML + plain-text templates for account confirmation, password reset, welcome email, and password-changed security alerts.
  - Added `src/lib/supabase/admin.ts` (`SUPABASE_SECRET_KEY`, `sb_secret_...`) and wired `/api/auth/signup`, `/api/auth/forgot`, `/api/auth/reset`, and `/api/auth/password`.

---

## 2. Demo Data & Database Migration (Pushed to `grinder`)

- Applied `supabase/migrations/20261229000000_demo_fixes.sql` to production (**grinder**):
  - Sun–Thu (`0–4`) school timetable instead of Mon–Fri.
  - Varied evening focus session start times (`16:40–20:10`) instead of all `18:30`.
  - Added a 15-minute Geography session so Geography no longer shows 75% after 0 minutes.
  - Seeded 2 starter goals so `/goals` has live progress out of the box.
  - Removed hardcoded `grade = 10` from demo copies.

---

## 3. Bug Fixes & Visual / CSS Pass

- **Dashboard & Tonight:**
  - Fixed demo banner alignment (`flex-direction: row; justify-content: space-between`).
  - Removed duplicate purple exam countdown tile when the orange `ExamModeBanner` is active.
  - Stopped `"Your week, wrapped"` from stretching empty space; kept Tonight row minutes visible and titles wrapping on phone.
  - Tonight: filled the first progress bar segment (`25%` on start), restored rounded corners on the orange recall card, and filtered `"Up next"` to upcoming items only (`items.slice(i + 1)`).
- **Planner, Goals, Play, Parent View, `/about`:**
  - Restored `align-items: start` on `.g`/`.gp-grid` (only `.g.eq` stretches), removing empty vertical stretch on Planner timetable, Exam bosses, and Finished goals.
  - Removed nested card wrappers on Planner; anchored bar labels directly above each bar; explained orange over-limit bars in the subtitle.
  - Fixed Level 1 / 0 coins flash on first load by folding newly unlocked achievements' XP and coins into the same `/api/game` response.
  - Fixed Play XP label (`300 XP to Level 4` instead of `0 / 300 XP`), replaced `"Only 100% HP left"` on untouched bosses, and updated the streak quote so it doesn't clash with the locked `Unstoppable` badge.
  - Fixed Parent view standalone avatar negative margin and synced stat cards with the 14/30-day toggle.
  - Fixed tablet nav dock labels (kept visible at `721–980px`), hid floating Pal button at `≤1280px` so it never overlaps text on tablet/phone, and fixed Goals loading skeleton count (2 compact cards).
  - Updated `/about` speech-to-text tag to `"AI"` and Pal's tips location to desktop app pages; fixed singular/plural slips (`1 class`, `1 task`, `1 day`).
- **Typography, Wrapping, Motion Craft & SEO:**
  - Global text wrapping (`text-wrap: balance` / `pretty`), `overflow-x: clip`, `scrollbar-gutter: stable`, single-line button text (`white-space: nowrap`), `font-weight: 500+` on small text, slashed zeros in code, hanging punctuation, focus-ring preservation, hue-tinted shadows, multi-stop OKLCH gradients, and `isolation: isolate` on overlays.
  - Interaction polish: success pulse (`gp-pulse-ok`), blur-morph icon crossfade (`.gp-morph`), mask reveals (`.gp-reveal`), smooth `details[open]` expansion, frequency-of-use speed-up (`data-familiar`), shared-element exam transitions (`viewTransitionName: exam-${id}`), and 5-item chunking on Wrong Answers & Exam plans.
  - Added full OpenGraph/Twitter metadata, 1200×630 Night Desk `/opengraph-image`, PWA `/manifest.webmanifest`, SPA `<Link>` fixes, and `"Needs attention:"` prefix on `ErrorNote`.

---

## 4. New Features & Single-Call AI Compression

- **Single-call AI bundling (fewer AI calls & tokens):**
  - **Quiz + all 4 option explanations in 1 call** (`/api/quiz`, `/api/quiz/[id]/submit`, `/api/quiz/wrong`): pre-generates `wrong_reasons` for all 4 options so `"Ask Pal why"` on Quiz Review and Wrong Answers spends **0 extra AI calls** (with optional `"Ask Pal live"` fallback).
  - **Note summary + flashcards + self-check in 1 call** (`/api/notes/[id]/summarise`, `/api/notes/[id]/flashcards`, `notes.tsx`): bundles 6–8 flashcards and 2–3 self-check questions in the summary; `/flashcards` reuses them with **0 extra AI calls**.
  - **Handwritten notebook photo → clean notes + key points + starter cards in 1 vision call** (`/api/notes/scan`, `/study/[id]` Notes): snaps a notebook page into KaTeX markdown notes plus 1-click starter flashcards.
  - **Exam plan + high-yield cram tips in 1 call** (`/api/exams/[id]/plan`, `/exam/[id]`): bundles exam-day tips into the daily revision plan.
  - **Persona-aware AI cache keys** (`src/lib/ai/guard.ts` + AI routes): cache keys now include active personal rules (`exam_mode`, `struggling`, etc.).
- **Multi-source Flashcard Maker** (`/learn` → Flashcards, `/api/flashcards/generate`, `flashcard-maker.tsx`): create cards from a **Topic (AI)**, **My notes**, **My mistakes (no AI)**, or **Type / paste (no AI)**.
- **Socratic photo problem helper in Ask Pal** (`buddy.tsx`, `/api/explain`): snap a stuck maths/physics question; Pal guides step-by-step with hints instead of giving away the final answer.
- **Audio revision (`ReadAloud`)** (`read-aloud.tsx`): browser `speechSynthesis` (0 AI) with `1×`/`1.25×` speed in Study space Notes, Note summaries, and Flashcards.
- **Exam Hall Pace Mode** (`/papers`): fullscreen distraction-free sitting, live `min/mark` pace tag & progress bar, and 10-min / 5-min warnings.
- **Friend Co-op Pact** (`/friends`): weekly shared study target with any accepted friend + live progress ring.
- **1-click "Reschedule overdue"** (`/work`): spreads overdue tasks onto upcoming free evenings via `balance.ts` rules (no AI).
- **7,680-Variant Weekly Wrapped + 1-Click PNG Download** (`src/lib/wrapped-card.ts`, `review.tsx`): 8 themes × 8 patterns × 12 real-minutes comparisons × 10 headlines + 11 study archetypes, live `Shuffle vibe` button, and pure-Canvas `1080×1350` PNG export.

---

## 5. Verification & Pending Setup

- **Verified:** `npm run check` passes (`next typegen`, `tsc --noEmit`, `eslint`, all 10 `src/lib/*.check.ts` rule checks). Visual and interactive checks passed on `http://localhost:3000` with zero console errors.
- **Pending on your side:**
  - Add `SUPABASE_SECRET_KEY` (`sb_secret_...`), `RESEND_API_KEY`, and `RESEND_FROM` in Vercel (and `SUPABASE_SECRET_KEY` in `.env.local`), verify `zaber.tech` in Resend, and rotate the Resend key shared in chat.
  - Add team name & grade level(s) to `src/app/about/page.tsx`.
  - Commit and deploy when ready.
