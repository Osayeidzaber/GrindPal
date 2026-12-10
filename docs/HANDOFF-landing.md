# Handoff: landing page interactive demos (Dec 10 2026)

Continues the "Codebase And Main Page" session, which died on a usage limit right after
creating the landing demos but before verifying them. This file records what that session
built, what this one finished, and what's left. Nothing is committed — never commit `.env*`.

## What the previous session built (all in the working tree, uncommitted)

The static landing mocks became real interactive demos (all client-side, no network, nothing saved):

| Piece | File | What it is |
|---|---|---|
| `HeroStage` | `src/components/gp/hero-stage.tsx` | Hero demo: RubberSegment scenario picker (Normal night / Exam crunch / Messy page) → diary card → tonight's-plan card. Tasks tick with strikethrough, "Xm left" + progress bar live, per-scenario done-state is remembered, "Done ✓ · Replay" when cleared. Messy page: blurred diary line + flagged "?" task that takes one tap to fix (with spark) before it can tick. Pal avatar + bubble react to every state. |
| `VibeDemo` | `src/components/gp/landing-demos.tsx` | Formal/Fun/Brainrot segment + 4 situation chips → real `companionSay()` lines + Pal mood. |
| `WeekDemo` | same | "Smooth my week" toggle over the `.wl-*` bars (150m Thursday → spread). |
| `WhatIfDemo` | same | Wraps the app's `WhatIf` slider in `what-if.tsx`. |
| `LiveTimer` | same | Focus-timer mock that actually counts down (Start/Pause/Again). |
| `FlashDemo` | same | FlipCard deck with Knew it / Forgot + tally. |
| `BrandLogo` | `src/components/gp/brand.tsx` | Shared mascot-image + Grind**Pal** wordmark (header + footer). |
| Footer | `src/app/page.tsx` | 4-col footer, anchor nav to `#diary-scan #timetable #focus-timer #practice #pal #crunch`, parent/teacher signup links. |

`src/app/page.tsx` wires them in; `src/app/landing.css` carries the new `.lp-*` styles
(every class used has a rule; `.lp-vibe-line`/`.lp-footer-facts` are styled by parent selectors).

## What this session finished

1. **Full functional browser pass — all green.** Hero scenarios (tick, replay, hover→diary highlight,
   smudge fix, per-scenario state), timer, flashcards, vibe demo, week/what-if, footer anchors,
   image loading, no horizontal overflow at 525px. Screenshots of the hero verified visually.
2. **Fixed the React console error** ("Encountered a script tag while rendering React component"):
   the prefs script in `src/app/layout.tsx` moved from `<body>` into a `<head>` element, and
   `suppressHydrationWarning` was added to `<html>` (the script mutates `documentElement.classList`
   before hydration, which otherwise logs a hydration-mismatch error for users with large-text /
   high-contrast / reduce-motion saved). Verified: console clean with `gp_prefs` set and unset,
   classes still apply before first paint.
   - **Do not** "fix" this with `next/script strategy="beforeInteractive"`: its inline scripts are
     queued in `__next_s` and only executed by `app-bootstrap.js` (after first paint) — the prefs
     flash comes back. Confirmed in `node_modules/next/dist/client/script.js` + `app-bootstrap.js`.
3. **Fixed leftover "(s)" plurals** (the QA session's pass missed these):
   - `src/lib/game/companions.ts` — worried lines now use `{items}` `{tasks}` `{quests}` `{are}`
     tokens filled by `companionSay` ("1 quest is overdue" / "3 quests are overdue").
   - `src/lib/scan-report.ts` — `pl()` helper; "class(es)/thing(s)/topic(s)/subject(s)" now agree,
     including has/have and needs/need verbs.
   - `src/lib/game/state.ts` — "overdue task(s)" in next-up reasons.
   (One `day(s)` remains in `api/exams/[id]/plan/route.ts` — it's inside an AI prompt, not UI.)

## Checks run (all pass)

`npx tsc --noEmit` · `npm run lint` · `SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=x HASH_SALT=x npm run build`
· client chunks contain no `supabase`/`openrouter` strings · rule self-checks unaffected
(`node --experimental-strip-types --no-warnings src/lib/*.check.ts` still applies to tonight/nudges/exam-plan).

## Not done / next agent

- [ ] **Desktop-width visual sweep (≥1024px)**: only ~525px was screenshotted (the in-app browser
      panel kept going hidden at other sizes). Check the hero two-column layout, bento grid,
      footer 4-col grid, and the vibe section at 1280px; also a phone 375px pass.
- [ ] Landing state persists across reloads via React state only (nothing in localStorage) — fine,
      but the scenario picker is *uncontrolled-persisted*: if a tester leaves it on "Messy page",
      that's expected, not a bug.
- [ ] `FlipCard` and `RubberSegment` need real pointer events; a programmatic `.click()` on
      FlipCard does nothing. Fine for users, annoying for test scripts.
- [ ] PROJECT.md's `/` row now says "Landing: interactive hero demo, bag-to-bed demos, Pal vibes,
      crunch bento, footer" — keep it in sync if the page changes again.
- [ ] Still open from earlier handoffs: commit everything (only when asked), real-Supabase click
      through of signed-in pages, shop/notes/grades UI, tab icon.
