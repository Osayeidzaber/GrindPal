# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

A website first; a phone app that wraps the website comes later. Phones are a first-class viewport (≤720px gets a bottom tab bar).

## Users

- **Primary: secondary and upper-secondary students (about 12–18).** They come home with a paper school diary full of homework and test dates, and need to know what to do tonight and get it done.
- **Secondary: parents and teachers.** They sign up with their own role and, once a student links them with a one-time code, see that student's totals only. They never see the student's raw data.

## Product Purpose

GrindPal is a smart study space. The core loop: the student snaps their school diary, AI reads the homework and tests and shows what it read and what it couldn't, the student confirms, the items become tasks with real due dates worked out from their timetable, tonight's plan is built, and they work through it with a focus timer, practice tests and flashcards. Time studied, homework done and mastery are tracked per subject.

Success: a student opens it after school, and within a minute knows tonight's plan and starts working.

## Positioning

**Diary photo → tonight's plan.** A photo of the student's own paper diary becomes dated tasks and a plan for tonight, using their timetable. Other study apps start from an empty to-do list; GrindPal starts from the diary the school already makes them keep.

## Operating Context

- After school, at home, often on a phone.
- Inputs are physical: a handwritten or printed school diary, a timetable, a syllabus.
- Built for the GlenTech hackathon brief "Your Smart Study Space".
- Friends see totals only (study time, streaks, leaderboard), never content.

## Capabilities and Constraints

- Features: diary scan, tasks, schedule/timetable, subjects and topics, exams with study plans, notes, flashcards, quizzes, grades, goals, focus timer, Pal study coach, friends and leaderboard, XP/streaks/missions/bosses/shop, parent and teacher accounts.
- AI is scarce by design: cached, daily per-user quota, at most 2–3 model calls per request. Anything rules can do (tonight's plan, game, leaderboard, next-up) is done without AI.
- AI output is always shown for confirmation, including what it could not read.
- Security: the browser never talks to the database provider; all data goes through the app's own API.
- Stack and design system already exist; see `docs/PROJECT.md` and `AGENTS.md`.

## Brand Commitments

- Name: **GrindPal**. Mascot: **Pal**, with moods (grind, focus, done, panic, sleepy, thinking) in `public/pal/`.
- Tone: formal but fun. Pal's vibe is user-selectable: formal, fun, brainrot.
- Game mechanics exist, but the product reads as a calm study app, not a game.
- Rejected directions (CRM look, game look, light theme) must not return; details in `docs/PROJECT.md`.

## Evidence on Hand

- Demo account and seed data: `supabase/seed/demo.sql`, demo login (`src/app/api/auth/demo/`).
- The hackathon brief.
- Real student feedback exists but is not in the repo yet. Ask the user for exact quotes or numbers before using any; never paraphrase or invent them.
- No customers, press, benchmarks or pricing exist. Do not fabricate them.

## Product Principles

1. **Start from what the student already has.** The diary, the timetable, the syllabus: input should be a photo, not typing.
2. **Tonight first.** Every screen should help answer "what do I do now?".
3. **Show the AI's work.** Never act on AI output silently; show what was read and what wasn't.
4. **Motivation without noise.** XP and Pal encourage; they never turn study into a game screen.
5. **Privacy by default.** Friends and adults see totals, not content.
