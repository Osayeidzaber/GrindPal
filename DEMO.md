# GrindPal: demo script and guide checklist

For the GlenTech Summit I AI Hackathon, "Your Smart Study Space". This maps every part of the segment guide to where it is in GrindPal, then gives a 3-minute demo you can run start to finish.

Say your grade level and tech stack first (the guide asks for this):
**Next.js + React, Supabase (database, login, row-level security), free AI models (Gemini, Groq, OpenRouter) through our own server, deployed on Vercel.**

## 1. Our user and their pain point (guide "Your Task" steps 1–2)

- **User:** a secondary student (about Grade 7–10) with 8+ subjects, a paper school diary, and tests coming up.
- **Pain point:** homework is written in a paper diary and forgotten; they don't know what to do tonight or where to start before exams.
- **Our idea:** start from the diary the school already makes them keep. One photo becomes tonight's plan.

## 2. Guide checklist: where each part is

| Guide requirement | Level | Where in GrindPal |
|---|---|---|
| My Subjects: add and view subjects, a card per subject | 1 | **Subjects** (a card per subject with time, topics, homework and quiz average); Setup scans or types them |
| My Work: homework, tests, deadlines, mark done / not done | 1 | **My work** (Menu → My work): every task grouped Overdue / Today / Tomorrow / This week; tick for done, tick again for not done; edit, delete with undo. Also Today and Tonight |
| My Learning: notes, flashcards, a short quiz | 1 | **Study**: Practice test, Flashcards, Notes, Teach Pal |
| AI Helper (required) | 1 | Diary reader, Quiz maker, Note summariser, Flashcard maker, Ask Pal (study buddy chat), exam revision plan. Full list: **/about** |
| At least three working screens | 1 | Today, My work, Diary, Tonight, Focus, Study, Planner, Subjects, Goals, Progress, Rewards, Friends, Settings |
| Clear instructions, understood in under a minute | 1 | **1-minute tour** on first visit (7 stops on the real screens) + the **Today's goal** strip, which always shows the one next step |
| Saved data | 2 | Everything is saved to the database (Supabase), per user, with row-level security |
| Personalisation | 2 | Students enter their own subjects, timetable, dates, targets, goals, Pal's name and vibe |
| Clear, pleasant design | 2 | Dark "Night Desk" design, one action colour (mint), phone layout with a floating tab bar |
| Progress view | 2 | **Progress**: study minutes per day, by subject, quiz trend, streak |
| Grade Tracker with current and predicted grades | 2 | **Progress → Marks and predicted grades** (trend line through your marks), plus "what if my next mark is…" |
| Multiple users (student, teacher, parent) | 3 | Parent and teacher accounts; a student links them with a one-time code; they see totals only (**/family**) |
| Charts of study habits | 3 | Progress charts, Family charts, week load in Planner |
| Accessibility (large text, high contrast) | 3 | **Settings → Display**: large text, high contrast, reduce motion |
| Several AI features working together | 3 | Diary reader → tasks → tonight's plan → quiz on the same subject → weak topics feed the exam plan |
| Senior students (O/A Level, IGCSE) | extra | **Past papers** (timed sitting, mistake log by topic, grade from the board's threshold table) and **Study → Exam technique** (question decoder + command-word trainer). Built from research: seniors rely on past papers but practise untimed, don't learn from mistakes, and lose marks on command words |
| Study space for A Level, O Level, SSC and HSC | extra | **Study space** (Menu → Study space, or **Open study space** on any Subjects card): pick a curriculum, then a space per subject with papers (upload a PDF or save a link), nested notes, topics, logged attempts with marks and grade, and spaced review of notes. Paper marks show in **Progress** with a "Revise next" pick (**Why this?** explains it); quiz mistakes add their weak topic to the subject's Topics tab |
| Hard mode | extra | **Study → Practice test → Hard**: harder questions, 25 s per question instead of 60 |
| Focus mode, logged as progress, visible to parents | extra | **Focus**: server-timed sessions; counted in Progress; parents and teachers see focus time per day |

### Rules from the guide

- **Sample data only:** the "Try the demo" button signs into a sample student. Nicknames are used, never real names.
- **Photos:** diary photos are deleted right after reading. For judging, demo with the typed diary or the sample account. Ask the organisers if diary photos are OK for your demo, since the guide says not to collect photos.
- **AI responses aren't hardcoded:** every AI answer is generated live from the student's input (cached only when the input is identical).
- **AI content is checked:** AI drafts (diary items, flashcards) are shown for the student to check before saving.
- **"AI can make mistakes":** every live AI answer shows this.
- **Well-being:** "Feeling overwhelmed?" gives simple, safe steps and says it isn't medical advice.
- **Credit:** /about lists every library, component set, icon set and font we didn't make, and says we used AI coding assistants.

## 3. Where the AI is and how it decides (every team member should know this)

- **Logic first, AI last.** Rules handle anything they can: typed diary lines ("Physics: worksheet by Fri"), "term: meaning" flashcards, greetings in Ask Pal, tonight's plan, due dates from the timetable, weakest-topic ranking.
- **AI only when it adds something:** reading a diary photo or messy text, writing quiz questions, summarising notes, explaining a topic.
- **Never twice:** the same input returns the saved answer (cache), each student has a daily AI limit and a short gap between calls.
- **Several providers:** if one free model is busy, the next is tried.
- Full table with limits: **/about** ("How it works & AI" in the menu).

## 4. The 3-minute demo

1. **Landing (15 s):** "Messy diary, Calm night." Press **Scan page** on the hero to show Pal reading the diary, then **Try the demo**.
2. **Today (30 s):** point at **Today's goal**: step 2 of 4, one button. Show tonight's list, drag one task to reorder, tick one off (burst + undo).
3. **Diary (40 s):** type `Physics: worksheet Q1–6 by Fri` and `Maths test Monday`. Read it: point out "read by rules, no AI". Then add a messy line to show the AI path and the "AI can make mistakes" note. Add to plan.
4. **My work (15 s):** everything in one list; tick done, tick again for not done.
5. **Tonight / Focus (25 s):** start one task: timer, recall, break. Mention focus time is logged for parents.
6. **Study (30 s):** Practice test in **Hard mode** (25 s per question). Notes → pick subject and topic → Make flashcards.
7. **Progress (15 s):** charts and predicted grades.
8. **Parent view (10 s):** a parent sees totals only.
9. **Close (10 s):** /about: where the AI is, its limits, credits.

## 5. Honest limits to say out loud

- AI can misread handwriting or write a wrong quiz answer; that's why students check drafts and every answer is labelled.
- Grade predictions are a straight-line trend, a guide, not a forecast.
- Free AI models can be slow or busy; the app falls back to another provider or tells the student.
