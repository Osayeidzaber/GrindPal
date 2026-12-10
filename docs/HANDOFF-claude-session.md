# Handoff: Claude session (10 Dec 2026)

This session stopped part-way through, as asked. Other agents were editing the same working tree at the same time, so this lists what THIS session changed and what is left open.

## State when stopped
- `npx tsc --noEmit` and `npm run lint` were clean (0 errors) on the last check. The 2 warnings are in `src/components/rb/FuseButton.tsx`, which another agent added.
- The last production build passed, before a one-line copy change in `src/components/gp/review.tsx`.
- **The code changes are NOT committed.** This commit contains only this note, because the working tree also holds other agents' unfinished edits.
- Supabase migration `20261213000000_guardian_links.sql` **is applied** to the hosted project "grinder". `.env.local` exists locally and must not be committed.

## Files other agents were editing at the same time (left alone)
- `src/components/gp/ui.tsx`: `Segmented` now uses the React Bits `RubberSegment`.
- `src/components/rb/*`: React Bits components.
- `src/app/page.tsx`: an `Appear` wrapper. It briefly didn't compile mid-edit.

## Done in this session

### Landing page (2 critique passes, score 22 → 27/32)
- **Hero:** the hero is a "diary in, plan out" demo, now shared as `src/components/gp/demo.tsx`.
- **One button label:** every signup button says "Scan my diary".
- **Trust:** a privacy chip ("Photos are deleted as soon as they're read"); this is true, see `discardPhoto` in `src/lib/uploads.ts`.
- **Lower half:** "From bag to bed" evening walk-through.
- **Phones:** the headline sits first, with the demo directly under it.
- **Critique snapshots:** `.impeccable/critique/`.

### Parent and teacher accounts
- **Migration:** `supabase/migrations/20261213000000_guardian_links.sql`.
- **Roles:** `profiles.role` is student, parent or teacher. It's set at signup and locked by a trigger.
- **Linking:** the student makes a one-time code (8 letters, 24 hours) with `create_link_code`; the adult redeems it with `redeem_link_code`.
- **Data access:** adults have NO table access to student data. They read only through `my_students()` and `guardian_student_view()`, which check the link first.
- **Friends:** friend requests only work between students.
- **API:**
  - `src/lib/api.ts`: `requireStudent` refuses adults; new `requireGuardian`.
  - `/api/family`, `/api/family/[id]`, `/api/link-code`, `/api/guardians`, `/api/guardians/[id]`.
- **Shared logic:** `src/lib/guardian-view.ts`.
- **Pages:** `src/app/family/` (list plus a detail page per student). Student side: the "Parents and teachers" section in Settings (`src/components/gp/guardians.tsx`).
- **Signup:** a Student / Parent / Teacher picker in `src/components/gp/auth-form.tsx`. Social sign-in stays student-only.
- **Routing:** `src/proxy.ts` sends adults to `/family` and students away from it. This is a routing hint only; the database enforces access.
- **Tested:** making a code works, and a student is refused from `/api/family`.
- **NOT tested:** the parent side end to end (signing up a parent, redeeming a code, the detail page, and an unlinked parent being refused).

### Motion and UI (installed `motion`, `vaul` and `sonner`)
- **Motion tokens:** one easing curve plus speed tokens (`--ease`, `--dur*`) at the top of `src/app/(app)/app.css`. The bouncy curve is removed.
- **`MotionConfig`:** in `shell.tsx`. It respects the in-app Reduce motion setting.
- **Toasts:** a Sonner `<Toaster>`. The dashboard's tick-off now uses a toast with Undo.
- **Bottom sheet:** the phone "More" menu is a Vaul sheet (`src/components/gp/sheet.tsx`).
- **Dashboard entrance:** `src/components/gp/reveal.tsx`.
- **Titles:** `.gp-display` for page titles; `PageHead` uses it.
- **Login and signup side panel:** shows the landing demo (`src/app/(auth)/layout.tsx`).

### New features
None of these need AI except the optional "Second opinion from AI" button in Teach Pal.

| Feature | Where | Files |
|---|---|---|
| Teach Pal: explain a topic; marked against your own notes and flashcards; gap flashcards | Study → Teach Pal | `src/lib/teach-check.ts` (+ `.check.ts`), `src/app/api/teach/route.ts`, `src/components/gp/teach.tsx` |
| What-if grades slider | Progress, on each subject with marks | `src/components/gp/what-if.tsx`, `src/lib/grade-math.ts` (now shared with `stats.ts`) |
| Smooth my week (7-night load chart and balancer) | Top of Planner | `src/lib/balance.ts` (+ `.check.ts`), `src/components/gp/week-load.tsx` |
| Homework calendar (month view, due dates from timetable, lesson hand-in times) | Planner → "Homework calendar" | `src/components/gp/calendar.tsx` |
| Memory forecast (reviews due per day, subject strength, 5-minute rescue) | Study → Flashcards | `src/components/gp/memory.tsx` |
| Pack my bag (next school day checklist) | Dashboard | `src/components/gp/bag.tsx` |
| Week in review (full-screen story) | Progress → "Your week in review" | `src/components/gp/review.tsx` |

Self-checks:
```bash
node --experimental-strip-types --no-warnings src/lib/teach-check.check.ts
```
```bash
node --experimental-strip-types --no-warnings src/lib/balance.check.ts
```

## Open / next
- [ ] Commit the code once the other agents' edits have settled. Never commit `.env*`.
- [ ] Test the parent and teacher flow end to end with a second account.
- [ ] Test on a real account that has a timetable, marks and flashcards: the What-if slider, the Memory forecast, Pack my bag, and the lesson chips in the calendar.
- [ ] The Week in review story isn't checked visually (the browser pane was hidden).
- [ ] The hackathon brief's rule "Do not collect real names, passwords, or photos" is still unresolved. The user said they'd handle it another way.
- [ ] Delete the stray `GrindPal/.claude/launch.json` (the working one is in the parent folder).
- [ ] Update `docs/PROJECT.md` for the features in the table above. It already covers the parent and teacher accounts.
