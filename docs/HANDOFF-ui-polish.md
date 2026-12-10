# Handoff: UI polish, React Bits, prod test server (Dec 10 2026)

Stopped mid-task on request. Other agents are editing the same tree, so several of the edits below are **uncommitted in shared files**. Check `git diff` on those files before you build on them.

## Done (tested on dev, phone width 375px)

### Prod test server
- `.claude/launch.json` has `grindpal-prod`: `LOCAL_HTTP=1 npm start -p 3001`.
- `next.config.ts`: `LOCAL_HTTP=1` drops `upgrade-insecure-requests` and HSTS. Without that, Safari forced https on localhost and CSS didn't load.
- Headers are fixed at build time, so for a local prod run use `LOCAL_HTTP=1 npm run build`. A normal build keeps the https headers.
- Restart the server after every build. Chunk names change, so a running server keeps serving stale CSS.
- Two servers may be running: an old build on 3001 and the current one on 3002.

### Bugs fixed
- **"Profile not found" on every login.** Migration `20261213000000_guardian_links.sql` wasn't applied. The user pushed it with `npx supabase db push --remote`.
- **`/api/coach` 500.** It queried `goal_progress.percent`, which doesn't exist; it now computes `current_value / target`. Coach also gets the open tasks and is told never to invent subjects.
- **`/pal` gallery.** Now 404 in production (`notFound()`).
- **Signup overflow on phones.** `.au` uses `minmax(0,1fr)`; the nickname label has `minWidth: 0`.
- **Pluralisation.** "1 day(s)" / "item(s)" → proper singular/plural in the diary, tonight, game state and scan-report text.
- **Page-switch flash.** The old page used to fade/slide out over the new one. `app.css` view-transition rules now hide `::view-transition-old` immediately, and the new page slides in over ~260ms.
- **Tab bar pill on the wrong tab.** `useSlidingPill` in `ui.tsx` now re-measures with a ResizeObserver; the tab bar pill transition is 0.16s.
- **Dashboard greeting.** It showed the build-time "Good afternoon"; it now waits for the date and player data.
- **Scrolled header/tab bar state.** It no longer carries over to the next page (`shell.tsx` scroll effect resets `data-down` / `data-scrolled`).

### Features
- **Google button** (`google-button.tsx`): our own `.gp-btn` pill, with the real GIS button invisible on top and scaled to cover the whole pill.
- **Back button** (`shell.tsx` + `.gp-back` in `app.css`): phones only, on non-tab pages. It does `router.back()` after in-app navigation, else goes to `/dashboard`.
- **Typed subjects in Setup.** Done by another session (`(auth)/setup/page.tsx`). The Planner button says "Scan timetable" when no timetable exists.

### React Bits (`src/components/rb/`, installed via shadcn `@react-bits/*-TS-TW`)
- `components.json` is minimal; `shadcn init` was NOT run (it would rewrite `globals.css`).
- `eslint.config.mjs` turns off `react-hooks/refs` and `set-state-in-effect` for `src/components/rb/**` only.
- `motion` was put back to `^15` after the installer downgraded it.
- `BellToggle.tsx`: `blur-0` → `blur-none`. Tailwind v4 has no `blur-0`, so the label stayed blurred.
- Colour props must be hex for StarBorder and SpecularButton: they compute colours in JS and can't read CSS vars.
- Where each one is used:
  - **LatticeLoader:** diary "Reading your diary…" (`diary/page.tsx`).
  - **RubberSegment:** inside `Segmented` in `ui.tsx`, so every segmented control.
  - **SquishSwitch:** the Settings display toggles.
  - **StarBorder:** dashboard "Start tonight". The label is wrapped in a span because a global link colour overrode it.
  - **FuseButton:** Focus "Finish early": tap, 3s undo, then `stop()`. Uses `pauseOnHover={false}`. Verified it saves the session.
  - **BellToggle:** `components/gp/reminder.tsx`. A Settings "Remind me" toggle (localStorage + Notification permission). `useHomeworkReminder` in Shell fires once at `study_start` while the app is open.
  - **StatusMark:** dashboard "Tonight's list" tick; an invisible checkbox sits on top for a11y.
  - **SpecularButton, Heatwave, AnimatedContent:** landing page via `components/gp/landing-fx.tsx`: hero CTA, stage background, feature rows (`.lp-show-grid` now carries the 2-col grid).

## Not finished / next
1. **StatusMark tick not visually verified.** A test task "Test: maths sheet" was just created for the test account; check it on `/dashboard`, then delete it.
2. **Final checks not run after the last edits.** Run `npx tsc --noEmit`, `npm run lint`, then `LOCAL_HTTP=1 npm run build` and restart prod.
3. **Desktop check for the landing changes.** Check SpecularButton and Heatwave at desktop width; they were only checked on phone.
4. **Slow diary reading.** AI reading takes ~14s.
5. **Test data in live Supabase.** The test account (password in the session scratchpad, not in the repo) has tasks, a goal, a flashcard, a quiz and focus sessions.

## Files with my uncommitted edits (shared with other agents)
`next.config.ts`, `eslint.config.mjs`, `package.json`, `package-lock.json`, `.claude/launch.json`, `src/app/(app)/app.css`, `src/app/landing.css`, `src/app/page.tsx`, `src/app/pal/page.tsx`, `src/app/(app)/{dashboard,diary,focus,settings}/page.tsx`, `src/app/api/{coach,diary,tonight}/route.ts`, `src/lib/{game/state,scan-report}.ts`, `src/components/gp/{shell,ui,google-button,auth-form}.tsx`.
