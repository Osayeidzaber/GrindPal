# Feature audit & work plan notes — 2026-12-11

> **Update (same day, later):** built since this was written — demo mode, AI disclaimer on the coach, Hugeicons credit,
> first-minute tour, `/play` Rewards (missions, bosses, shop, badges, level), companion/vibe/nickname settings,
> Notes tab with summarise + note→flashcards, subject add/edit/delete + target %, exam add/delete, mark delete,
> unfriend, Tonight in the nav, dark error pages. See PROJECT.md "Known gaps" for what's still open.

**Findings only. No code was changed for this document.**
Truth source: the code as it stands in the working tree (uncommitted, multi-agent).
Docs (PROJECT.md "Known gaps", PLAN.md) are partly stale — see §6.

Requested by the user: (1) hero status, (2) "ensure the implementation of each feature" —
what is documented but not actually in the UI, (3) make the dashboard better/nicer/proper.
All three are captured here as findings + open decisions. Implementation waits for the
user's scope approval.

---

## 1. Hero — status and pending decision

The "Codebase And Main Page" session DID renew the hero before it died on the usage limit:

- Static mock replaced by `HeroStage` (`src/components/gp/hero-stage.tsx`): interactive
  diary→plan demo, 3 scenarios (Normal night / Exam crunch / Messy page), tick-off with
  strikethrough, live "Xm left" + progress, smudge-flag fix flow with spark, Pal mood/bubble
  reacting to every state, per-scenario done-state kept while switching.
- New landing demos (`src/components/gp/landing-demos.tsx`): VibeDemo (real `companionSay`),
  WeekDemo, WhatIfDemo, LiveTimer, FlashDemo. Footer + anchor nav added.
- Verified: full functional browser pass green (2026-12-10, see `docs/HANDOFF-landing.md`);
  hero screenshots good at ~525px; fixes made there: layout script console error + hydration
  warning, "(s)" plurals in companions/scan-report/state.
- **Open decision (user):** look at http://localhost:3000 and choose — keep as-is, visual
  refresh (bigger treatment / more react-bits effects), or rethink the concept.

## 2. Feature map — documented features vs real UI

Legend: DONE = wired + usable · PARTIAL = some of it exists · MISSING = backend only, no UI.

| # | Feature | Status | Evidence / what exactly is missing |
|---|---|---|---|
| 1 | Tonight's plan + Tonight Mode | DONE | `/tonight` (`(app)/tonight/page.tsx`): plan, "Too much tonight?" move, per-item focus, recall note (GET/POST /api/notes), optional 3-Q quiz, break step |
| 2 | Diary scan flow | DONE | `/diary`: upload → parse → editable review → commit. Only UI path that creates tasks/exams today |
| 3 | Setup | PARTIAL | Timetable scan + typed-subjects fallback done; **syllabus scan UI absent** (backend supports kind="syllabus"; setup/page.tsx:26 hardcodes timetable — a comment says deliberate) |
| 4 | Exams + exam plan | PARTIAL | `/exam/[id]` plan page DONE. But: **no "add exam" UI** (POST /api/exams never called), **no delete exam**, no exams-list page; countdown only as *next* exam card + calendar dots |
| 5 | Focus timer + pause | DONE | `/focus`: server-timed, pause/resume, breaks, note, auto-tick tasks, recent sessions |
| 6 | Practice tests + flashcards | DONE | `/learn` tabs; hard mode; due-cards; Knew/Forgot |
| 7 | Quiz history / retake | MISSING | GET /api/quiz and GET /api/quiz/[id] have **zero callers**; past attempts only as aggregate average |
| 8 | Notes + summaries | PARTIAL | Notes exist only as the Tonight-recall side-effect. **No notes browser; GET/PATCH/DELETE /api/notes/[id], POST /:id/summarise, POST /:id/flashcards all unreachable** — two AI features invisible to judges |
| 9 | Teach Pal | DONE | `/learn` "teach" tab (`components/gp/teach.tsx`) |
| 10 | Ask Pal / explain | DONE | `components/gp/buddy.tsx`, mounted in shell top bar everywhere |
| 11 | Coach | DONE (thin) | Only entry: "Plan it" on `/focus` (focus/page.tsx:133). Fine, but undiscoverable elsewhere |
| 12 | Goals | DONE | `/goals` list/create/delete + rings; **PATCH (edit goal) unused** |
| 13 | Grades + progress | PARTIAL | `/progress`: add-mark form works, predicted grade, trend, What-if, habits charts. Missing: **edit/delete a mark** (PATCH/DELETE /api/grades/[id] unused), **weight field** in the add form, **no way to set subject `target_percent`** (what-if/"need X%" depends on it) |
| 14 | Subjects + topics | PARTIAL | Topic RAG cycle + add-topic + weekly-minutes editor exist. Missing: **no add/rename/delete/color subject** (POST /api/subjects, DELETE /api/subjects/[id] unused; subjects only born via setup/diary) |
| 15 | Schedule / planner | DONE | `/schedule` grid, WeekLoad smooth, month calendar |
| 16 | Friends + leaderboard | PARTIAL | Add-by-code, accept/decline, leaderboard tabs DONE. Missing: **unfriend** (DELETE /api/friends/[id] unused), **no friend list** outside leaderboard rows, no outgoing-request view |
| 17 | Game layer — display | PARTIAL | Dashboard fetches /api/game but renders only streak + weekly minutes + subject bars + nextUp. **Level/XP, coins, achievements, missions, bosses, companion mood+line, freezes, recent XP, weekly recap — computed server-side (`src/lib/game/state.ts:233+`), shown NOWHERE** |
| 18 | Game layer — actions | MISSING | **Zero UI callers**: POST /api/game/missions/claim, /api/game/bosses/claim, /api/game/shop (GET+POST), /api/game/equip. The whole "game, not a chore" pitch is invisible in the app |
| 19 | Companion + vibe settings | MISSING | /api/me PATCH accepts companion, companion_name, vibe, nickname, timezone, theme — Settings exposes only large_text / high_contrast / reduce_motion / study_start (`(app)/settings/page.tsx:15-19`). Pal never reflects the chosen companion |
| 20 | Theme pref | MISSING | `theme` column + /api/me field; no UI, no runtime handling in prefs.ts |
| 21 | Accessibility | PARTIAL | 3 toggles + boot script DONE (see §5 script note); large-text/contrast verified pre-paint 2026-12-10 |
| 22 | Password forgot/reset | DONE | `/forgot`, `/reset-password` pages exist and are wired (login link, /auth/confirm hop) — doc gap in PROJECT.md is stale |
| 23 | Google + Discord login | DONE | `google-button.tsx` on login/signup (student role); Discord via /auth/oauth |
| 24 | Parent/teacher loop | DONE | Link codes in Settings (`guardians.tsx`), redeem on /family, adult dashboards with focus/homework/grades/exams/quiz avg, unlink both sides |
| 25 | Study log manual minutes | DONE | `/subjects` form |
| 26 | Pack-my-bag | DONE | dashboard card (`bag.tsx`) |
| 27 | Homework reminder | DONE | settings toggle + shell-wide `useHomeworkReminder` |
| 28 | `/pal` gallery | DONE (dev-only) | 404s in production, by design |

### Orphan API surface (complete list, no UI caller anywhere)

- Fully unused routes: `/api/game/shop` (GET+POST), `/api/game/equip`,
  `/api/game/missions/claim`, `/api/game/bosses/claim`,
  `/api/notes/[id]` (GET/PATCH/DELETE), `/api/notes/[id]/summarise`, `/api/notes/[id]/flashcards`
- Unused methods on used routes: POST/DELETE `/api/exams`, GET `/api/quiz` (+`/[id]`),
  PATCH/DELETE `/api/grades/[id]`, POST/DELETE `/api/subjects`, DELETE `/api/topics/[id]`,
  PATCH `/api/goals/[id]`, DELETE `/api/tasks/[id]`, DELETE `/api/flashcards/[id]`,
  DELETE `/api/friends/[id]`, most `PATCH /api/me` fields, syllabus branch of `/api/scan`

## 3. Dashboard — current state (read 2026-12-11)

`src/app/(app)/dashboard/page.tsx`, 12-col grid, main span-7 + side span-5:

- **Main:** greeting + mood Pal (panic ≤3d exam / grind / done) · hero card "N things tonight"
  + StarBorder "Start tonight" (empty state → "Add today's diary") · nudges list ·
  tonight's list with optimistic StatusMark ticks + undo toast · Revise chips → /exam/[id]
- **Side:** PackBag (next school day) · next-exam countdown row · streak / this week / last week
  CountUp stats · "Study X next" · time-per-subject bars with inline weekly-target editor

Observations (candidates, NOT yet a design):

1. **The game economy is invisible** — /api/game is already fetched; level, XP, coins, missions,
   bosses, achievements, companion line are dropped on the floor. Biggest doc-vs-reality gap
   AND the cheapest big win (data is in the same response).
2. **Pal is generic** — fixed 3 moods; `loadGame` returns companion mood + vibe-aware line.
3. **No first-run path** — a brand-new student sees mostly empty cards; rubric L1 demands
   "clear instructions so a new user understands it in under a minute". A setup checklist
   (timetable → diary → first focus) would answer it.
4. **AI usage not surfaced** — GET /api/me returns `ai.usedToday`/`dailyLimit`; nowhere shown
   (rubric: understanding AI limits).
5. **Side column stacks below on phones** — the 4 most useful side cards (bag, exam, stats,
   next-up) are second-fold on the device the user tests on most.
6. `/tonight` and `/exam/[id]` are reachable ONLY from this page (not in nav) — the dashboard
   carries the whole funnel; its hierarchy matters more than any other page.

## 4. Hackathon-compliance findings (P0, from brief + memory, still open)

1. **Demo mode** — brief hard rule: "Use sample data only. Do not collect real names,
   passwords, or photos." The core loop (photo + email/password signup) conflicts.
   `supabase/seed/demo.sql` exists; **nothing consumes it**. PLAN.md §3.8 fix: a "Try the demo"
   button (landing + login) that signs judges into the seeded student. Unbuilt.
2. **Credit for react-bits** — `src/components/rb/*` (16 components from reactbits.dev) is the
   largest code area; the brief requires crediting third-party code. No attribution exists
   (no CREDITS section/file). Also GSAP/motion libs are fine (OSS) but cheap to list.
3. **AI disclosure** — live AI replies must say AI can make mistakes; `disclaimer` is returned
   by /api/explain etc. — spot-check every AI surface renders it (buddy panel, diary review,
   exam plan, teach). Not yet verified one by one.

## 5. Nav surface (for context)

- Desktop top nav: dashboard, diary, schedule, subjects, learn, focus, goals, progress,
  friends + Settings + Ask Pal (shell.tsx:15-25).
- Phone (≤720px): tabs = dashboard/diary/learn/focus; everything else behind "More".
- `/tonight`, `/exam/[id]`: dashboard-only entry. `/family` for adults.

## 6. Doc staleness

- PROJECT.md "Known gaps" (Dec 2026): Google button, /forgot//reset-password, grades/progress/
  explain/settings pages are all NOW BUILT — the list above is the accurate one.
- PROJECT.md "student-only, no parent or teacher logins" (What-it-is section) contradicts the
  shipped family feature; needs a reword.

## 7. Open decisions (blocking implementation)

| # | Decision | Options |
|---|---|---|
| D1 | Hero | keep / visual refresh / rethink — user checking localhost:3000 |
| D2 | Scope of "implement every feature" | all of §2 PARTIAL/MISSING, or a P0 set: game UI (missions/bosses/shop/level/coins), companion+vibe settings, notes browser (+summarise/+cards), demo mode |
| D3 | Dashboard direction | keep bento, add game layer + first-run checklist + companion line (recommended); full redesign is riskier and late in the hackathon |
| D4 | Where game UI lives | fold into dashboard + a new /play (missions/shop/bosses/achievements) page vs everything on dashboard |
| D5 | Syllabus scan | keep deferred (deliberate) or add UI |
| D6 | Small CRUD gaps | unfriend, exam add/delete, grade edit/delete+weight+target, subject rename/add, goal edit, quiz history — batch them in one "management pass"? |
| D7 | Commit policy | tree is huge & uncommitted across sessions; commit checkpoints per workstream? (never without explicit ask) |

## 8. Suggested execution order (for approval, not started)

1. Demo mode + credits + disclaimer spot-check (§4) — hard rules, judge-facing.
2. Game layer UI: dashboard surfacing + /play page (missions, bosses, shop, achievements,
   level ring, coins) — uses the already-fetched payload; biggest rubric delta.
3. Companion + vibe in Settings; Pal follows the companion.
4. Notes browser + summarise + note→flashcards (2 AI features the rubric can't see today).
5. Management pass (D6) as one sweep.
6. Dashboard polish per D3 (first-run checklist, phone fold order, AI usage chip).

Each step ends with `npx tsc --noEmit`, `npm run lint`, dummy-env build, browser check,
and an update to this file / a dated handoff note.
