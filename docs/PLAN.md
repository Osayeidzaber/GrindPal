# GrindPal: the connected workflow plan

Sources: the GlenTech segment guide, [SCENARIOS.md](SCENARIOS.md) (real student problems, Save My Exams / Seneca workflows), [CONNECTED.md](CONNECTED.md) (backend chain).

## The one chain everything hangs on
Syllabus (photo/PDF/typed) → **Chapters** per subject → Work (homework, tests, exams linked to chapters) → Learning (notes, cards, quizzes, past papers per chapter) → Focus time + test results → **Mastery per chapter** → Today's next step and Tonight's plan → Progress, grades, parent/teacher view.
Every screen reads from and writes to this chain. Nothing stands alone.

## Copied from Save My Exams / Seneca, done our way
| Their step | Ours | Part |
|---|---|---|
| Pick level, board, subjects | Setup: level + subjects, 1 minute | Subjects |
| Spec → topic list | Snap/upload **your own** syllabus → chapters (works for SSC, O Level, school tests) | Subjects |
| Revision notes per topic | Notes + AI summary per chapter | Learning |
| Topic questions with mark scheme | Chapter quiz, hard mode (harder, shorter timer) | Learning |
| Past papers + mark schemes | Past papers linked to chapters | Subjects/Learning |
| Memory strength / smart revise | Mastery from quiz + paper results, spaced cards due | Learning/Progress |
| Wrong answers list (Seneca) | **Wrong answers** list per chapter, re-quizzed | Learning |
| Revision planner from exam dates | Exam → plan spread over days left, weakest first | Work/Today |
| Parent/teacher dashboard | Guardian view: focus minutes, mastery, grades | Progress |

## The six problems → flows
1. **Late work** → Snap diary (multi-page) → real due dates → Tonight's plan → **Due soon** nudge the day before.
2. **Where to start** → **Start here** button on Today: starts Focus on the weakest chapter of the nearest exam.
3. **Night before** → exam countdown + plan spread across days; **Behind plan** re-spreads when you miss a day.
4. **Not retaining** → every Focus session ends with a 3-question self-test; mastery counts results, not minutes.
5. **Stress** → Today shows tonight only; **I'm overwhelmed** cuts tonight to the 1–2 most urgent things; Progress shows the pile shrinking.
6. **Scattered** → one subject page holds everything; diary photo, typed text and **chat screenshot** all go through one reader.

## Onboarding (under a minute, then a checklist)
1. Level + subjects. 2. Snap syllabus (optional, "later"). 3. First exam date (chips: next week, 2 weeks…). Done → Today.
Checklist card on Today (from `/api/setup/progress`): timetable, syllabus per subject, first diary, first focus. Disappears when done.

## Build order
1. Apply migration `20261225000000_connected_chapters.sql` (needs your OK).
2. Syllabus scan screen (multi-photo camera) + chapter list per subject.
3. Focus picks a chapter; post-session self-test writes mastery.
4. Start here, Due soon, Behind plan, I'm overwhelmed (rules, no AI).
5. Wrong answers list; hard mode check.
6. Onboarding 3 steps + Today checklist.
7. Chat-screenshot input (reuse diary reader).
8. Demo data for the four personas; 3-minute demo script from SCENARIOS.md.

## Rubric check
Level 1: Subjects, Work, Learning, AI helper ✓. Level 2: saved data, personalisation, progress, grade tracker ✓. Level 3: parent/teacher view, charts, accessibility, several AIs together ✓. Hard mode ✓. Focus mode logged as progress, visible to guardians ✓.
