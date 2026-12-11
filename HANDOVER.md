# HANDOVER: read this first

Updated 11 Dec 2026. GrindPal is a study app for students aged about 12–18: a photo or typed page of the school diary becomes tonight's plan. Built for GlenTech Summit I AI Hackathon, "Your Smart Study Space" (judging on **21 Dec 2026**).

## Read in this order
1. `AGENTS.md`: hard rules (security, Next 16 pitfalls, checks before handing over, never commit unless asked).
2. `PRODUCT.md` and `DESIGN.md`: who it's for, and the "Night Desk" design (dark tiles, mint is the one action colour).
3. `DEMO.md`: **the hackathon guide mapped to every feature**, the rules checklist, where the AI is, and a 3-minute demo script.
4. `docs/PROJECT.md` and `docs/BACKEND.md`: code map and every API. These are older than this file; where they disagree, this file wins.

## Do these first (not done yet)
1. **Push the two newest database migrations** (the app keeps working without them, but these features stay empty until you do):
   ```bash
   cd GrindPal && supabase db push --remote
   ```
   - `20261219000200_profile_avatar.sql`: profile pictures (Settings → You and your Pal).
   - `20261220000000_past_papers.sql`: the Past papers page. Until pushed it shows "Could not load past papers".
   - Already pushed: `20261219000000_topics_on_notes_cards.sql`, `20261219000100_delete_account.sql`.
2. **Set env vars on Vercel:** `DEMO_EMAIL`, `DEMO_PASSWORD` (a sample student account) and `CLAIM_SECRET`. "Try the demo" needs the first two.
3. **Build a sample demo student with real-looking data** (subjects, timetable, 5–6 tasks across overdue/today/tomorrow, an exam in 3–5 days, marks, a week of focus sessions, 2–3 past papers with mistakes, a linked parent). Empty screens demo badly.
4. Run a production build before deploying: `SUPABASE_URL=https://dummy.supabase.co SUPABASE_PUBLISHABLE_KEY=dummy npx next build` (stop other `next dev` servers in this folder first). The last few sessions only ran `tsc` and `lint`, because another dev server was running in the folder.

## What was built (this session, 11 Dec)

### App shell and navigation
- **Nav:** a short pill (Today, Tonight, Study, Focus + Menu), centred in the top bar on desktop, floating at the bottom on phones. It shrinks while you scroll down.
- **Push-over drawer** with every page, grouped Today / Plan / Learn / You, your avatar on top, and a search box at the bottom (by your thumb). It stays open until you close it (✕, Menu, Esc, swipe left). Opens by: Menu, swipe from the left edge (phone), resting the mouse on the left edge (desktop). The page card keeps your scroll position.
- **Phone gestures:** swipe sideways on Today/Tonight/Study/Focus to change tab; swipe right anywhere on other pages to go back. Press and hold a tab for 2 shortcuts. The Menu icon morphs into ✕.
- **Page wipe:** a purple sheet sweeps over the page when going from the landing page to log in / sign up / demo, then slides away on the next page. Skipped with reduced motion.
- Code: `src/components/gp/shell.tsx`, `wipe.tsx`, `nav-autohide.tsx`.

### Motion layer (`src/components/gp/motion-kit.tsx`, end of `src/app/globals.css`)
- Faint shared mint light on cards near the cursor (kept low-key on request); magnetic primary buttons; press shrink and spring; hover lift on task rows.
- Tick burst and a tiny vibration on phones when any checkbox is ticked.
- List add / remove / reorder / undo animations via `@formkit/auto-animate` (wired after hydration to avoid a mismatch).
- Final calm pass: one easing `cubic-bezier(.22,1,.36,1)`, 0.25–0.35s durations, no double animations, slower ambient loops. All off with reduced motion.

### Pages
- **Landing (`src/app/page.tsx`, `landing2.css`):** short copy, live demos (diary → plan, timer, flip card, week crunch, Pal vibes, what-if grade, friends), parents section, footer with a big wordmark. Two critiques were run and fixed (one mint action, no gradient text, no fake stats, nav hides on scroll).
- **Today:** "Today's goal" strip (4-step path, the only main button; step 4 ticks after 10 flashcards reviewed). Below it: tonight's list (drag to reorder, untick allowed), exam countdown, streak, time per subject, heads up, "Type it instead" quick add with subject chips, pack my bag, study next, level, weekly recap on Sun/Mon, reminder. "Feeling overwhelmed?" (2+ tasks left): breathe, just one thing, lighten tonight.
- **My work (`/work`):** every homework/test/deadline in one list, grouped Overdue / Today / Tomorrow / This week / Later; tick done / not done, edit, delete with undo; one add bar; subject filter; tests coming up. This is the guide's Level 1 "My Work".
- **Past papers (`/papers`, new, for seniors):** sit a paper timed (counts as focus time), log score, minutes and the board's grade thresholds, grade + "marks needed for next grade", mistake log by topic, "where you lose marks", trend by subject. Rules only.
- **Study → Exam technique (new, for seniors):** question decoder (finds the command word and marks, says what a full-mark answer needs, about a minute per mark) and a command-word trainer. 18 command words written in our own words. Rules only.
- **Tonight, Diary, Planner, Subjects, Study, Focus, Goals, Progress, Rewards, Friends, Settings, Exam, Family, sign-in pages, Setup, 404/error:** all rebuilt to the canvas design (`design/canvas/`).
- **Settings:** avatar picker (Pal mood + colour; no photo uploads, because the guide says no photos), exams (add/edit/delete), timetable, replay tour, download my data, change password, delete account (type DELETE), parents and teachers.
- **How GrindPal works (`/about`):** every feature with whether it uses AI or rules and its limits, how AI use is kept small, data and privacy, and **credits** (React Bits, Cult UI, Magic UI, Hugeicons, fonts, libraries, AI coding assistants). The guide requires both.
- **Tour (`src/components/gp/tour.tsx`):** welcome card with "1-minute tour" (7 stops) or "Full tour" (every page). Spotlights the real feature, names the next page, never yanks you to another page. Replay from Settings.

### AI: logic first, AI last (`src/lib/ai/precheck.ts`, `guard.ts`)
- Typed diary lines like `Physics: worksheet by Fri` are read by rules (no AI). Too-short input is refused before AI. Same input (ignoring spacing/case) returns the cached answer.
- Flashcards need a subject and topic. "term: meaning" lines become cards with no AI; short notes get cards on the topic.
- Ask Pal answers greetings and thanks without AI.
- Old diary pages work: past due dates become "overdue" on tonight's list.

### Data / API added
- Migrations: `topics_on_notes_cards`, `delete_account` (pushed); `profile_avatar`, `past_papers` (**not pushed yet**).
- APIs: `/api/papers`, `/api/papers/[id]`, `/api/auth/password`, `/api/me/export`, `DELETE /api/me`, `PATCH /api/exams/[id]`. The game state now returns `todayCounts`.
- `/api/me` reads `avatar` in a separate query, so a missing column can't break sign-in.

## Research: what senior English-medium (O/A Level) students struggle with
From Daily Star, TBS, Prothom Alo and Cambridge/exam-technique sources (see the chat of 11 Dec):
- Past papers are the main revision tool, but students rush them untimed and don't learn from mistakes. **→ built: Past papers.**
- Marks lost by misreading command words and not matching the marks. **→ built: Exam technique.**
- Grades depend on each session's threshold table. **→ built into Past papers.**
- Heavy private tuition and coaching on top of school. **→ idea: tuition sessions in the timetable, with homework from tutors.**
- University applications (UCAS deadlines, IELTS, SAT) and local admission tests, where Bangla terminology trips them up. **→ ideas: an applications deadline tracker; English ↔ Bangla term flashcards.**

## Ideas for the next 10 days (in order of value)
1. Sample-data button for brand-new accounts, so judges who sign up don't see empty screens.
2. Tuition and coaching in the Planner (tutor sessions, tutor homework), very common for seniors.
3. Applications tracker: UCAS/university deadlines, IELTS/SAT dates as countdowns next to exams.
4. Bilingual flashcards (English term → Bangla term) for local admission tests.
5. "Make flashcards from my mistakes" button on Past papers.
6. Keep everything else stable: rehearse the DEMO.md script, test on a real phone, have the typed-diary fallback if AI is slow.

## Known issues and notes
- Not verified in a browser with real data: drag to reorder, ticking from Today, the overwhelmed helper, long-press shortcuts (one synthetic test didn't open the menu).
- The guide says "do not collect real names, passwords, or photos": we use nicknames, delete diary photos right after reading, and avatars are drawn. Demo with typed diary text. Sign-up still needs a password.
- `AGENTS.md` and `docs/PROJECT.md` describe some older details. The nav rule in AGENTS.md is updated.
- Design canvas (Claude Design): https://claude.ai/artifact/FJE988c5WE8LW9iYJUrzzX. Source in `design/canvas/` (`wrap.sh` builds the boards; phone boards now use the new nav).
