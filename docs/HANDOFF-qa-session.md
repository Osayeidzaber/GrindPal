# Hand-off: QA / stress-test session (Dec 10, 2026)

Stopped mid-task at the user's request. Other agents are editing at the same time. This file records what this session did and where it stopped.

## How to run what I tested
- Local production build over plain HTTP: `LOCAL_HTTP=1 npm run build`, then `npm run start -- -p 3001`. The `LOCAL_HTTP=1` flag drops HSTS and `upgrade-insecure-requests`; without it Safari forces https on localhost and the CSS doesn't load.
- Always restart the prod server after a rebuild. A rebuild swaps chunk filenames, and the old server then returns 404 for the JS and pages hang on skeletons. Another agent rebuilding `.next` at the same time causes the same problem.
- Test account: a student account on the user's email (ask the user for the password; it is not in the repo). It has 3 test subjects, a few tasks, a goal, a flashcard and quizzes in the live Supabase DB.
- DB migration `20261213000000_guardian_links.sql` has been pushed (it was missing; logins failed with "Profile not found.").

## Done (in the code, verified unless noted)
1. **Google button** (`src/components/gp/google-button.tsx`): our own pill with a "G" icon. Google's real GSI button sits on top at opacity 0.001, scaled to cover the whole pill.
2. **Prod headers** (`next.config.ts`): HSTS and upgrade-insecure only when `LOCAL_HTTP` != "1".
3. **Signup overflow on phones**: `.au` uses `minmax(0,1fr)` and `.au-form` has `min-width:0` (`landing.css`); the nickname label has `minWidth:0` (`auth-form.tsx`).
4. **Coach API** (`api/coach/route.ts`): `goal_progress` has no `percent` column, so the percentage is now computed from `current_value/target`. The coach also gets the real open tasks and is told never to invent subjects.
5. **`/pal`** dev gallery returns 404 in production.
6. **Plurals**: "day(s)", "item(s)" and "line(s)" replaced with real singular/plural in the diary, tonight and game-state routes and in `scan-report`.
7. **Setup: "No photo? Type your subjects"** (`(auth)/setup/page.tsx`): chips, case-insensitive dedupe, max 30, all-lowercase names get a capital first letter, saves via `/api/setup` with `mode:"merge"`.
8. **Planner** button reads "Scan timetable" when there are no slots and "Rescan timetable" otherwise.
9. **Tonight timer ring centred** on phones (`justifyContent:center` on the ring row).
10. **Sticky hover on touch**: all single-line `:hover` rules in `app.css` and `landing.css` are wrapped in `@media (hover: hover)`. Before, the mint primary button turned white after a tap.
11. **Recall step**: the copy said "3 things from General" when the task had no subject; it now says "this task".
12. **Quiz with no topics** (`api/quiz/route.ts`): falls back to the subject, or to all subjects for "Any subject". Before, it always failed with "Pick at least one topic or a note." **NOT yet verified in the browser** (needs rebuild + restart).

Items 10–12 are written but not yet in a running build.

## Stress test results (all passed)
- Bad JSON, missing fields, too-long strings, negative or too-large numbers, bodies over 100 KB: all get clean 400/413 responses.
- Wrong or other users' UUIDs: 404. Non-UUID ids: 400. Student calling `/api/family`: 403.
- Logged out: every `/api/*` returns 401 and pages redirect to `/login?next=…`. A logged-out POST gets 403.
- An `<img onerror>` goal title renders as text (no XSS).
- Five parallel "done" requests on one task, plus toggling it done/todo repeatedly: XP and coins were awarded only once.

## Where I stopped / still to do
- Rebuild and restart prod, then verify items 10–12: start a 5-question practice test with "Any subject" on /learn.
- Still to click through in the UI: Progress "Add mark", Settings toggles (large text, contrast, reduce motion), Flashcards tab, Teach Pal, Ask Pal sheet, the More menu, "Stop here" and "Too much tonight?" on Tonight, Friends "Copy".
- Desktop-width layout sweep (only phone width at 375px was swept).
- Minor issues seen, not fixed:
  - `POST /api/tasks` with an empty body returns 201 with nothing created.
  - Validation errors show raw zod text, e.g. "title: Invalid input: expected string…".
  - Diary AI read takes about 14 s.
  - Planner "week of homework" chart looks sparse with few tasks.
