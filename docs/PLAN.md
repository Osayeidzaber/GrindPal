# GrindPal: research and build plan (for review before coding)

Status: **plan only.** Nothing in this document is built yet, except the "Where do I start?" backend route (§3.2), which was started before this plan and is waiting for review.

## 1. What the guide asks for

The brief is "Your Smart Study Space". Its six student problems are:

| # | Problem (from the guide) |
|---|---|
| P1 | Forgetting deadlines or submitting work late |
| P2 | Not knowing where to start when exams are close |
| P3 | Leaving everything until the night before |
| P4 | Studying for hours without retaining much |
| P5 | Feeling stressed and overwhelmed, with no clear plan |
| P6 | Notes, tasks and reminders spread across many places |

How we're judged (100 points): works and meets Level 1 (20), **one connected space** (20), **quality of the AI feature and understanding its limits** (20), creativity (10), UX and design (10), demo (10), honest AI disclosure (10).

The levels:
- **Level 2 bonus:** saved data, personalisation, a pleasant design, a progress view, and a **grade tracker with predicted grades**.
- **Level 3 bonus:**
  - Charts of study habits.
  - **Accessibility options (large text, high contrast)**.
  - **Several AI features working together**.
  - Multiple users (a parent/teacher view). We skip this on purpose: the app is students only.
- **Named extras:** **hard mode** (done) and **focus mode logged as progress** (done).

### ⚠ Two guide rules that affect us

1. **"Use sample data only. Do not collect real names, passwords, or photos."** Our real product takes passwords and diary photos.
   - Fix: add a **demo mode**, a "Try the demo" button that signs in to a seeded sample student with sample subjects, tasks, quiz history and sample diary/timetable photos. Judges never type a password or upload a real photo.
   - Real sign-up stays for real use, with a note on the sign-up page. Photos are already deleted after reading, and nicknames are used instead of real names.
2. **"Live AI responses must tell users that AI can make mistakes"** and **"pre-made AI content must be checked by the team."**
   - Every AI screen already shows the disclaimer.
   - We must hand-check the demo account's AI-generated sample content before judging.

## 2. Research: what students actually say

**Method note:** Reddit is blocked everywhere I can reach it: automated fetches, the app's browser pane, and the Claude extension in your Chrome all refuse reddit.com. The Student Room (UK GCSE/A-level students, the closest match to our user) **was** readable in your Chrome, so it's the main forum source below. The rest is Quora, university study-skills guides, a 2026 study on missed assignments, and design analyses of other apps.

### Student Room threads (real Year 11–13 students)

- **"Year 11 GCSE Revision"** ([t=7555929](https://www.thestudentroom.co.uk/showthread.php?t=7555929)):
  - The asker doesn't know where to start because they "haven't even learnt all the content yet."
  - What other students recommend:
    - **RAG-rate every syllabus topic** (red/amber/green by confidence, plus "not covered yet") and start with the red and amber ones.
    - Keep **an error log** for maths (each wrong question plus one line on why).
    - End every session with a **2-minute test**: write the three things you're most likely to forget, then check them cold the next day.
    - Keep sessions **small**, 3–4 a week rather than marathons.
    - Use flashcards *after* understanding, not before.
- **"Serious procrastination and attention span advice"** ([t=7701337](https://www.thestudentroom.co.uk/showthread.php?t=7701337)):
  - A Year 11 student loses whole evenings to YouTube Shorts on the **same laptop they need for revision**, then feels **guilty** when asked if homework is done, and repeats the cycle.
  - They tried a "dopamine detox" for one day. They want **friction**, not a total block.
- **"Feeling too overwhelmed with revision and homework"** ([t=7676029](https://www.thestudentroom.co.uk/showthread.php?t=7676029)):
  - One subject's homework eats every free period, so they've done **zero revision in another subject** all year, right before mocks.
  - Replies say to talk to the head of year or a trusted teacher.

- **"Need advice with balancing Year 13 biology with Year 12 revision"** ([t=7553082](https://www.thestudentroom.co.uk/showthread.php?t=7553082)):
  - "everything leaves my brain as soon as I finish the exams" (student, mentions ADHD).
  - They can't balance revising **old** content with learning **new** content, and fear one pushes out the other. The only reply: split by days (new on weekdays, old at weekends).
- **TSR "Study Together" thread:** the busiest study thread on the forum (900+ replies). Students check in to study *alongside* others. Social accountability works.

### College Confidential (US high school students and parents)

- **Paper planners are still preferred** by many: "swears by the paper planners"; "just selected a paper planner". This supports our approach: **keep the paper diary and scan it**, instead of asking students to switch to typing everything.
- **What students do that works:**
  - "I do my homework almost immediately after I get home (20 minute break)". A **fixed start time**.
  - "a giant whiteboard … with assignments due within 3 days". A **short horizon**, not a whole-term list.
- **Parents asked for an app "that lets me see his workload"**. We deliberately don't build that (students only), but the friends board shows totals only, never tasks.

What this adds to our plan:
- **Use the student's own topic list as a red/amber/green map**, which our syllabus topic statuses already are.
- **The 2-minute end-of-session recall** confirms §3.1's recall check, and it's cheaper than a quiz.
- **Gentle friction inside the study tab**, not blocking.
- **A no-guilt tone.**
- **Keep the paper diary**: scanning it beats asking students to retype.
- **"Next 3 days" horizon** on the Dashboard instead of a long list.
- **A "start time" the student picks** ("homework starts 4:30"). Tonight Mode nudges at that time.
- **"Study together" presence** with friends: see which friends are in a focus session right now (totals only, no content).
- **Old-content review**: Tonight Mode adds one 10-minute review of an *older* topic on weekends, so last year's work isn't lost.
- **Warn when a subject has been neglected for days** while another eats all the time.

| Problem | What we found | Source |
|---|---|---|
| P1 deadlines | A planner's real weakness is *remembering to check it*. Students rely on a second reminder (a friend, an alarm). In a 2026 study, students blamed missed submissions mostly on outside factors, especially **deadline timing** clustering and illness. | BU student blog; King & Loddick 2026 (Northampton) |
| P2 where to start | "Choosing where and when to start may be the hardest part." Advice: **start with what you know least**, give the most time to the hardest topics, check the exam format first. | CMU; Algonquin; Ontario Tech; Newcastle |
| P3 night before | Causes are emotional (fear of failure, perfectionism, "I'll feel ready later") plus **unrealistic sense of time**. What works: a **fixed homework time**, a **10-minute start rule**, removing the phone, doing it with friends. | Monash; NIU; UNC; Fastweb student article |
| P4 not retaining | Rereading feels productive but only builds *recognition*. **Self-testing (active recall), spacing and mixing subjects** beat it. Recall feels harder, so students avoid it. | Barnard; Pearson; TES (top GCSE student) |
| P5 overwhelmed | Quora answers: **only look at the next item**, split work into **10–15 min chunks with a clear outcome**, do the nearest deadline first, take a 10-min break, talk to a teacher/trusted adult. | Quora threads (several) |
| P6 scattered | Students run a "stack" (Anki + Notion + Forest) and keep feeding each by hand. Planners get abandoned because of **setup and editing friction** and "the feeling of using it". Simple systems survive. | Study-app roundups; DEV student experiments; Cal.com |
| Motivation | Streaks work, but **breaking one resets motivation**. Supportive framing plus recovery (streak freezes) keeps people. Punishment (Forest's dead tree) drives some away. | Mobbin study of 859 streak designs; UX University |

**How other tools solve parts of this:**
- **Things 3:** nothing is in "Today" unless you put it there. It feels calm.
- **Todoist:** a date-driven Today list that fills up and overwhelms.
- **Anki and Brainscape:** decide *what to review next* from how well you knew each card.
- **Quizlet Learn:** repeats missed cards.
- **Notion:** powerful but a blank page you maintain yourself.
- **Forest and Finch:** handle focus and mood, not the work itself.

**No tool starts from the student's paper diary and timetable.** That is our gap and our creativity point.

## 3. Solutions: what to build, mapped to each problem

AI is used where it adds understanding (reading, planning, questions, explanations) and **plain rules** do everything else. AI budget per student per day: the existing quota of 40 calls and a 4-second minimum gap. Every AI result is cached by its input.

### 3.1 Tonight Mode (P3, P5, P4): the centrepiece

A "Start tonight" button on the Dashboard opens a calm, full-screen runner that shows **one thing at a time**:

1. **The first item**, auto-picked by rules (due soonest, then exam revision). The **10-minute start** button kicks off a focus timer with "just 10 minutes; stop after if you want" (the procrastination fix). Normal length is the task's estimate.
2. **Mark it done.** For revision or learning items, a **3-question recall check** on that topic (active recall).
   - AI writes the questions once per topic, then they're cached and reused (~1 call per topic, ever).
   - Wrong answers feed mastery and the flashcards.
   - Before the quiz, a **"2-minute recall"** box: "Write the 3 things you're most likely to forget." It's saved and shown *cold* at the start of tomorrow's session, then the student self-marks Got it / Forgot. No AI, from the Student Room thread.
   - **Stay-on-task friction:** if the tab is hidden during a focus block (Page Visibility API), the timer pauses and the mascot says "Pal's waiting, 6 minutes left." There's no blocking and no shame copy, from the procrastination thread.
3. **Short break screen** (5 min, optional), then the next item.
4. **"Too much tonight?"** button: rules move the lowest-priority, not-due-tomorrow tasks to later days (PATCH `planned_for`), and show what moved. No AI.
5. **End summary:** minutes, tasks done, topics to revisit, streak kept. A "stop here" option is always visible, with no guilt copy.

**Builds on:** `/api/tonight`, `/api/focus`, `/api/quiz` (count 3), `/api/tasks/:id`. New: a recall-check cache keyed by topic.

### 3.2 "Where do I start?" exam plan (P2) — *backend started, needs review*

On each exam (Dashboard countdown, Planner):
- **Rules** rank the topics: quiz mistakes ×3, then not covered, then half done.
- **One AI call, cached** turns the ranking into a day-by-day plan to the exam date: mixed topics, spaced revisits, and *how* to study each day ("close your notes and write what you remember"), plus one **first step for the next 10 minutes**.
- The page shows **why** each topic is ranked where it is. This is the "explain how the AI decides" rubric point.

**Status:** the route `POST /api/exams/:id/plan` and the ranking rules (`src/lib/exam-plan.ts`, with a passing self-check) are written but unreviewed. There's no UI yet.

### 3.3 Deadline safety net (P1)

All rules, no AI:
- **Due-tomorrow banner** at the top of the Dashboard when anything due tomorrow isn't done.
- **Crunch warning:** if 3+ items land on the same day (the "deadline timing" cause from the study), suggest starting one earlier.
- **Optional browser reminder** at a time the student picks (Notification API while the tab is open). This is a "second reminder", not a promise. Push notifications for the phone app come later.

### 3.3b Balance check (P5, from the "too much homework" thread)

Rules only:
- If a subject has 0 study minutes for 7+ days while another has most of the week's time, the Dashboard shows "Geography hasn't had any time for 9 days. Add 20 minutes tonight?" with a one-tap add.
- Uses the per-subject minutes we already track.

### 3.3c Topic map: red/amber/green (P2, from the "GCSE revision" thread)

- On Subjects, every syllabus topic shows as a **red/amber/green/not-covered chip**, from the existing topic status plus quiz mistakes.
- The student can tap to change one.
- This map is exactly what the exam plan (§3.2) ranks, so the student sees *why* the plan starts where it does.

### 3.3d Study together and start time (P3, from TSR and College Confidential)

- **Friends:** a "studying now" dot next to friends who are in a focus session. Uses existing focus sessions; shows no subject or task names.
- **Setting:** "My homework starts at ___". If the tab is open at that time, a gentle reminder; the Dashboard says "Starts in 20 min".
- **Dashboard:** the "Next 3 days" strip replaces long lists; anything later sits behind "See the week".

### 3.4 Study buddy chat (P4, P5, AI requirement)

The backend `/api/explain` already exists with **no screen**. Add:
- A slide-over chat on Study and in Tonight Mode.
- "Explain this" on wrong quiz answers.

The rules are already in the prompt: guide, don't do homework; safe wellbeing tips only, never medical advice. It uses cached answers and shows the disclaimer.

### 3.5 Grades and predicted grade (Level 2 requirement)

The backend `/api/grades` already exists. Add a Grades screen:
- Enter marks, see the current average per subject.
- A **predicted grade** from a simple trend: weighted recent marks plus quiz average, shown with a range and "how it's calculated". No AI, so it's explainable.

### 3.6 Accessibility (Level 3)

Settings toggles saved to the profile:
- **Large text** (scales the root size).
- **High contrast** (brighter text, stronger borders, no tinted backgrounds).
- **Reduce motion** (forces the reduced-motion styles even if the OS doesn't ask).

### 3.7 Study-habit charts (Level 3)

On Subjects/Progress: a **minutes per day** bar chart (last 14 days) and a **quiz score trend** per subject. Plain SVG, no chart library. Data comes from `/api/progress` and `/api/study`.

### 3.8 Demo mode and the 1-minute tour (guide data rule and Level 1 "understand in under a minute")

- **"Try the demo"** on the landing and login pages signs in to a seeded sample account.
- **First-visit tour:** 3 short tips on the Dashboard (snap diary, start tonight, check progress) that can be dismissed.

### How the AI features work together (Level 3)

1. Diary photo → AI reads the tasks and tests.
2. Rules plan tonight.
3. Tonight Mode runs it.
4. The AI recall check finds weak topics.
5. Weak topics feed the AI exam plan and the flashcards.
6. The study buddy explains mistakes.

Each step's input is the previous step's output. This is the "one connected space" story for the demo.

## 4. Animations: smooth page switching

This uses the approach built into this version of Next.js and React: the `<ViewTransition>` component in React 19.3, Link's `transitionTypes` (Next 16.2+), and the browser View Transitions API. No animation library. Read from `node_modules/next/dist/docs/app/guides/view-transitions.md`.

| Where | Motion | Timing |
|---|---|---|
| Switching main sections (top nav) | **Directional slide + fade**: going to a tab further right slides content in from the right, going left from the left. Offset 24px (the guide uses 60; we keep it calmer). | old content leaves 150ms ease-in; new fades in 220ms after a 120ms delay, slide 380ms ease-in-out |
| Top bar and nav pill | **Anchored**: never moves during a page change, so there's a fixed reference point. The pill keeps its own slide. | — |
| Tabs inside a page (Study: test/cards, Goals: active/done, Friends: period) | **Crossfade** (same place, different content) | 200ms |
| Loading → content | Skeleton fades out quickly, content rises 8px and fades in | 150ms out / 220ms in |
| Tonight Mode steps | Current card slides up and out, next slides up and in, like a deck | 320ms |
| Dashboard exam tile → exam plan page | **Shared-element morph**: the countdown tile grows into the plan's header | 400ms |
| Reduced motion (OS setting or our toggle) | Slides removed, short crossfades kept (opacity only) | ≤150ms |

Rules:
- Nothing faster than 150ms or slower than 400ms for page changes.
- No bounce on page changes (bounce only on small "done" moments like the tick).
- No blur heavier than 2px.
- Clicks pass through during transitions (`::view-transition { pointer-events: none }`).
- Browser Back doesn't animate (a known Next limitation). That's fine.

**How we verify it:** click through every nav item in both directions in the browser pane, record the timing with the Performance panel or `document.getAnimations()`, and check with reduced motion on.

## 5. Build order (after you approve)

| Step | What | Why first |
|---|---|---|
| 1 | Page transitions (§4) | You asked for it, it touches every page, and it's low risk |
| 2 | Demo mode + seed data (§3.8) | Guide data rule; needed to test and judge everything else |
| 3 | Tonight Mode (§3.1) | Centrepiece: covers 3 of the 6 problems |
| 4 | Exam plan UI (§3.2) | Backend half-done; strong AI story |
| 5 | Deadline safety net, balance check, topic map, study together and start time (§3.3–3.3d) | Small, all rules |
| 6 | Study buddy chat (§3.4) | Backend exists |
| 7 | Grades + prediction (§3.5) | Level 2 requirement |
| 8 | Accessibility toggles (§3.6) | Level 3, small |
| 9 | Charts (§3.7) | Level 3 |
| 10 | Full click-through test with the demo account, and update PROJECT.md | — |

Each step ends with typecheck, lint, build, and a browser check.

## 6. Open questions for you

1. Demo mode: OK to add a seeded sample account? It needs one SQL seed file that you run in Supabase.
2. Tonight Mode as the centrepiece: agree, or is another problem more important for your demo?
3. Browser reminders (§3.3): include, or skip until the phone app?
4. Is anything here off-brief or not wanted?

## Sources

- **The brief:** GlenTech Summit I, AI Hackathon Segment Guide (PDF).
- **More forum threads:** [TSR: balancing Year 12/13 biology](https://www.thestudentroom.co.uk/showthread.php?t=7553082); [College Confidential: planner app search](https://talk.collegeconfidential.com/search?q=planner%20app%20homework).
- **The Student Room threads:** [Year 11 GCSE Revision](https://www.thestudentroom.co.uk/showthread.php?t=7555929); [Procrastination and attention span](https://www.thestudentroom.co.uk/showthread.php?t=7701337); [Overwhelmed with revision and homework](https://www.thestudentroom.co.uk/showthread.php?t=7676029).
- **Missed deadlines:** [King & Loddick 2026, why students fail to submit](https://link.springer.com/article/10.1007/s44217-026-01186-6); [BU student blog](https://blogs.bu.edu/comblog/2013/09/13/hannah-like-a-chicken-with-my-head-chopped-off); [UConn on deadlines](https://ugradresearch.uconn.edu/2018/10/04/deadlines-and-you-how-to-set-goals-and-keep-them).
- **Procrastination:** [Monash](https://www.monash.edu/student-academic-success/study-better/how-to-overcome-procrastinating-at-university/why-do-students-procrastinate); [NIU](https://niu.edu/citl/resources/guides/students/procrastination.shtml); [UNC](https://learningcenter.unc.edu/how-to-tame-procrastination/); [Fastweb](https://www.fastweb.com/student-life/articles/confessions-of-a-procrastinator-why-we-all-wait-until-the-night-before).
- **Where to start:** [CMU exam prep](https://www.cmu.edu/student-success/other-resources/need-advice/identify-problem/prepare-for-exams.html); [Ontario Tech](https://nool.ontariotechu.ca/study-skills/exam-prep/strategies-for-exam-preparation/figuring-out-what-to-study.php); [Algonquin](https://www.algonquincollege.com/library/2024/12/how-to-study-smart-reduce-stress-and-ace-your-exams/); [Newcastle](https://www.ncl.ac.uk/mediav8/academic-skills-kit/file-downloads/I'm%20about%20to%20start%20revising%20for%20my%20exams.pdf).
- **Retention and revision:** [Barnard](https://barnard.edu/studying-memory-comprehension); [Pearson on active recall](https://www.pearson.com/channels/blog/active-recall-study-technique); [TES, straight 9s](https://tes.com/news/how-i-got-straight-9s-gcse).
- **Feeling overwhelmed:** [Quora: overwhelmed before exams](https://www.quora.com/How-do-I-prevent-myself-from-feeling-overwhelmed-while-preparing-for-tests-exams); [Quora: don't know where to begin](https://www.quora.com/What-should-I-do-if-I-feel-so-behind-on-homework-that-it-makes-me-feel-overwhelmed-to-even-start-because-I-dont-know-where-to-begin).
- **Why planners get abandoned:** [DEV: why most study planners fail](https://dev.to/cryptic_melancholy/why-most-study-planners-fail-a-student-led-experiment-on-real-behavior-3h7i); [Cal.com planner apps](https://cal.com/blog/planner-apps-for-students).
- **Other tools:** [Things 3 vs Todoist](https://quik.md/things-3-vs-todoist); [How spaced repetition apps decide](https://mindtiles.ai/blog/best-spaced-repetition-apps-in-2026-learn-faster-remember-longer); [Study-app roundup](https://mystudylife.com/best-study-apps-for-students-2026/).
- **Streak design:** [Mobbin: 859 streak designs](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs); [UX University on streaks](https://newsletter.uxuniversity.io/p/streaks-are-the-most-effective-and).
- **Transitions:** Next.js 16 docs, `node_modules/next/dist/docs/app/guides/view-transitions.md`.
