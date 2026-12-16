# GrindPal: context

The *why* behind GrindPal: the brief we're answering, who it's for, what's been decided, and what's still open.
Read this before changing anything visible. The technical map is in [PROJECT.md](PROJECT.md); working rules are in [AGENTS.md](AGENTS.md).

Last updated: 11 Dec 2026.

---

## 1. The brief

**Event:** GlenTech Summit I · AI Hackathon (design segment). **Judging:** 21 Dec 2026.
**Problem statement:** "Your Smart Study Space". Students' homework, tests and notes are scattered across notebooks, chat groups and memory, and *nothing helps them know what to study next*. Build one connected study space where they organise subjects, track work, learn the material and get intelligent help from AI.

**Required parts:** My Subjects, My Work, My Learning, AI Helper (Level 1); My Progress (Level 2).

| Level | Asks for |
|---|---|
| 1 (required) | 3+ working screens (subjects, work tracking, a learning feature), one working AI feature, understood in under a minute |
| 2 (good) | Saved data, personalisation, clear design, progress view, **grade tracker with predicted grades** |
| 3 (stretch) | Multiple users (student + parent/teacher), charts of study habits, accessibility (large text, high contrast), several AI features working together |
| Extras | **Hard mode** (harder quiz, shorter timer); **Focus mode** (study time logged as progress, visible to parents/teachers) |

**Rules that bind us**
- Use sample data only. Don't collect real names, passwords or photos. (We keep the diary photo scan by deliberate team decision; photos are deleted right after reading. The demo uses the sample student.)
- AI responses can't be hardcoded; they must respond to the student's actual input.
- AI-made study content shown to users must be checked by the team; live AI answers must say AI can make mistakes.
- Well-being tips stay simple and safe; no medical advice.
- Credit any code, images or sounds we didn't make. Every team member must be able to explain where the AI is and how it works.
- At the start of the presentation, say our grade levels and tech stack.

**Rubric (100 points):** works and meets Level 1 (20) · solves the problem as one connected space (20) · quality and usefulness of the AI (20) · creativity (10) · UX and design (10) · demo and explanation (10) · honest AI disclosure and teamwork (10). Levels 2 and 3 earn bonus credit on top. Ties are broken by the "age-to-complexity" benchmark (state persistence and live API handling count for older students).

**Our goal:** as many points as possible. Every feature should be genuinely useful and memorable, not a checkbox.

---

## 2. Our user and pain point

- **User:** a secondary student, Grade 7–12, often O Level / A Level / IGCSE or SSC / HSC, with 8+ subjects, a paper school diary and tests coming.
- **Pain:** homework gets written in the diary and forgotten; close to a test they don't know where to start.
- **Idea:** start from the diary the school already makes them keep. One photo becomes tonight's plan, and the plan connects to everything else.

---

## 3. Decisions (don't undo without asking)

### Product
- **Diary scan stays.** The team decided to keep the photo scan as the headline feature (not replace it with sample pages).
- **Rules first, AI last.** If logic can do it, no AI call. Every suggestion has **Why this?** showing rules vs AI, steps and limits.
- **Save AI, connect it to the account.** No repeat AI calls for the same input; fresh answers are kept in **Saved by Pal** and reused by other screens.
- **Personal rules** (exam mode, catch-up, harder questions, smaller steps, simpler wording, senior mode) reshape the site, and each one is visible under **Shaped for you**.
- **What to study next** is a rule-based ranking with a concrete action and a visible score breakdown; it answers the brief's core pain point directly.
- **Study space** per subject (papers, notes, topics, spaced revision) for O/A Level and SSC/HSC students, linked from Subjects and Progress; quiz mistakes feed its Topics.

### Landing page
- Headline: **"Messy diary, / Calm night."**, all white. (Pink full stop and grey second line were tried and rejected.)
- No "diary photos are deleted" line in the hero.
- Hero demo: a pink **Scan page** button; scanning shows a scanner beam sweeping the page. Before scanning, hovering a diary line highlights it; after scanning, hovering a plan row highlights its source line, **except when the task is ticked** (highlighting a crossed-out item felt wrong).
- "From panic scribble to done. Four steps." is a pinned **horizontal** scroll section with a drawing progress line; it releases back to normal vertical scrolling after step 4.
- Footer links: gradient underline sweeps in on hover, link nudges right.

### Design
- Dark "Night Desk" bento. Mint is the only action colour. Hot pink is the landing accent.
- Rejected, never bring back: CRM-style light dashboard, game UI, light theme, merged top bar, bottom-only nav.
- Nav: short pill (Today, Tonight, Study, Focus + Menu), centred on desktop, floating at the bottom on phones, plus a drawer.

### Engineering
- The browser never talks to Supabase or AI directly. RLS on every table.
- Never commit unless asked; never commit `.env*`.

---

## 4. Where things stand (11 Dec 2026)

**Done**
- Every Level 1, 2 and 3 item, Hard mode and Focus mode (mapped in [DEMO.md](DEMO.md) and the README).
- Why this?, What to study next, Shaped for you + exam mode, personalised AI prompts, Saved by Pal, Study space linked into Subjects/Progress/quizzes.
- All 22 migrations applied to the Supabase project **grinder**.
- `npm run check` passes.
- Repo cleaned: old handover/handoff/audit notes, the design canvas folder, unused components and Next.js starter images removed (all recoverable from git history).

**Open**
- [x] **Demo account test data:** removed from grinder on 15 Dec 2026 (0/3 and 1/10 test quizzes, an unattempted quiz, the E2E note and paper, the Doppler effect and Stationary waves topics). Quiz average is now 63% from 2 quizzes, so no quiz rule switches on. Note: `supabase/seed/demo.sql` does not clear quizzes, notes, papers or topics.
- [x] **Vercel env vars:** `CLAIM_SECRET`, `DEMO_EMAIL`, `DEMO_PASSWORD` (and the rest from `.env.example`), then redeploy.
- [x] **Linked parent on the demo:** `parent.demo@grindpal.test` (password in `.env.local` as `PARENT_DEMO_PASSWORD`) is linked to the demo student on grinder; created 12 Dec 2026 by the last block of `supabase/seed/demo.sql`, because normal sign-up rejects `.test` emails. `/family` and `/family/[id]` clicked through at 375px and desktop.
- [ ] **AI cache vs personal rules:** cached AI answers don't yet include the student profile in the cache key, so an answer from earlier the same day may ignore a rule that has since switched on.
- [ ] **Click-through:** parent flow checked 12 Dec 2026 (teacher not yet); Study space paper upload + attempt logging haven't been clicked through end to end in the UI.
- [ ] **Commit:** a lot of work is uncommitted; commit when the team says so.
- [ ] **Index migration not applied:** `20261224000000_indexes_sorted_lists.sql` (notes, quizzes, subjects sort indexes) was added in the Dec 2026 redesign. Dry-run, then push to **grinder** only when the team says so.
- [ ] **404 mini-game:** the redesign replaced the 404's Pal-catch game with a calm sleepy-Pal page (brief: calm study app, not a game). `pal-catch.tsx` is still in the repo if the team wants it back.
- [ ] Test with someone who has never seen GrindPal (guide tip): time how long they take to reach a plan.

---

## 5. Words we use

| Word | Means |
|---|---|
| **Pal** | the mascot and AI study buddy (name and vibe set by the student) |
| **Tonight** | today's homework plan, built by rules |
| **Study space** | the per-subject workspace at `/study/[id]` |
| **Saved by Pal** | AI answers kept on the account (`ai_saved`) |
| **Shaped for you** | the personal rules that are on, shown on Today |
| **Exam mode** | the rule that switches on 7 days before a test |
| **Why this?** | the button that explains how a suggestion was made |
| **Night Desk** | the dark design system |

## Decisions (12 Dec 2026)
- Build for all six guide problems and all student types (owner's call), not one persona.
- Navigation reorganised to Today + the five rubric parts.
- Photos (diary, syllabus, chat screenshots) stay; owner chose to ignore the guide's no-photos rule.
- Speech to text: Groq Whisper first, Gemini fallback, browser Web Speech API last.
- "Shaped for you" moved from Today to Settings. Exams have their own page `/exams`.
- Migrations `20261224…indexes`, `20261225…connected_chapters`, `20261226…wrong_answers` applied to grinder.
