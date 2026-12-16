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

## 4. Solo run-of-show: video, then judges drive

I'm the only team member, so the judges are my co-pilots: they hold the phones, I narrate and point.

### Setup (before walking up)
- **My Mac:** signed into the demo account, tabs open in order: Today · Learning (Flashcards) · Progress · /about. Projector on the Mac.
- **My phone on a stand:** signed in as the parent (`parent.demo@grindpal.test`).
- **Judges' own phones:** a QR code to the live site. They tap **Try the demo**: each gets a private copy with sample data. No accounts, no real names (guide: sample data only).
- **Printed props:** 2–3 sample notebook pages (Physics: Waves, Maths, Geography: the demo student's subjects) and one sample diary page.
- **Warm the cache the night before:** on *my* account, upload the *same image files* of those pages through Make flashcards → From a photo. Identical file = cached answer, instant. A fresh camera photo is a new image and goes to the live AI (about 5 s when the free models are quiet; slower when they are busy).

### The run (about 5 min)
1. **Video (45 s).** Play the hook of `GrindPal-demo-v5-full.mp4`, pause: "Now you try it."
2. **Disclosure (10 s).** "Solo team, Grade __. Next.js, Supabase, free AI models through my own server. I designed, built and tested it; AI coding assistants helped me write code."
3. **Judges open it (20 s).** QR → Try the demo. While it loads: "You're a Grade 9 student. It's Sunday night."
4. **Diary → plan (40 s, judges' phones).** A judge reads a line from the printed diary page and types it in Diary: `Physics: worksheet Q1–6 by Fri`. Point at "read by rules, no AI". Add to plan → it appears in Today and My work. Tick it off.
5. **Photo → note → flashcards (60 s, my Mac).** Learning → Flashcards → Make flashcards → **From a photo** → upload the warm Waves page.
   - Pal answers: "this page is **Physics** · **Waves**. Right?" The judge says yes or changes it. *Nothing is saved until confirmed.*
   - Confirm → the note is saved under Physics/Waves (find it in the subject's Study space) and the cards appear as drafts, **0 extra AI calls** (they came with the scan).
   - Untick one card ("you check AI work"), add the rest. Mention **From my notes** does the same from any saved note.
6. **Test yourself (40 s, judges' phones).** Flashcards: flip and rate a few. Then Practice test → **Hard · 25 s**. Let a judge race the clock.
7. **Focus + parent (30 s).** Start Focus on the Mac. Pick up my phone (parent), refresh: totals only, never notes or marks.
8. **Honesty (20 s).** "AI misreads handwriting, that's why you confirm the subject and tick cards. Every AI answer says it can make mistakes." Show /about: where the AI is and its limits.
9. **Close (10 s).** Progress: the cards and quiz the judges just made are already counted.

### If something breaks
- AI slow or "took too long": "Free models are busy, which is why the app caches and falls back," then upload a warm page instead.
- Wi-Fi down: play the rest of the video and narrate over it.

### Cue card (under the laptop)
Video → stack → QR → diary line → photo, confirm, cards → flip + Hard → Focus + parent phone → honesty → Progress.

## 5. Honest limits to say out loud

- AI can misread handwriting or write a wrong quiz answer; that's why students check drafts and every answer is labelled.
- Grade predictions are a straight-line trend, a guide, not a forecast.
- Free AI models can be slow or busy; the app falls back to another provider or tells the student.
