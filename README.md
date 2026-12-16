<div align="center">

<img src="public/pal/png/icon-256.png" alt="Pal, the GrindPal mascot" width="96" />

# GrindPal

### Messy diary, Calm night.

**Your smart study space.** Snap the homework you scribbled in your school diary. Pal turns it into tonight's plan, keeps you focused, quizzes you on what's weak, and shows a parent the effort without the drama.

Built for **GlenTech Summit I · AI Hackathon** · problem: *"Your Smart Study Space"*

Team **NightDesk** · built solo by **Osayeed Zaber**, Grade 9

![Next.js 16](https://img.shields.io/badge/Next.js-16-0b0b0f?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-0b0b0f?style=for-the-badge&logo=react&logoColor=7fe3d3)
![Supabase](https://img.shields.io/badge/Supabase-RLS%20everywhere-0b0b0f?style=for-the-badge&logo=supabase&logoColor=3ecf8e)
![AI](https://img.shields.io/badge/AI-rules%20first-0b0b0f?style=for-the-badge&logo=googlegemini&logoColor=ff4fa3)
![Levels](https://img.shields.io/badge/Guide%20levels-1%20%C2%B7%202%20%C2%B7%203-0b0b0f?style=for-the-badge&logoColor=white)

<br/>

<img src="docs/readme/hero.svg" alt="Animated: a scanner sweeps a handwritten diary page and the homework appears as tonight's plan" width="100%" />

</div>

---

## Contents

- [Team and tech stack](#-team-and-tech-stack)
- [The problem](#-the-problem)
- [How a night goes](#-how-a-night-goes)
- [Everything the guide asks for](#-everything-the-guide-asks-for)
- [Where the AI is and how it decides](#-where-the-ai-is-and-how-it-decides)
- [Shaped for you: personal rules](#-shaped-for-you-personal-rules)
- [How it's built](#-how-its-built)
- [Safety, privacy and honesty](#-safety-privacy-and-honesty)
- [Run it](#-run-it)
- [The 3-minute demo](#-the-3-minute-demo)
- [Write-up](#-write-up)
- [Credits](#-credits)

---

## 👋 Team and tech stack

| | |
|---|---|
| **Team** | NightDesk |
| **Member** | Osayeed Zaber, Grade 9 (solo: product, design, code, testing) |
| **Tech stack** | Next.js 16 · React 19 · TypeScript · Supabase (Postgres, Auth, Storage) · Google Gemini and Groq · Vercel |
| **Built with AI help** | Claude Code (AI coding assistant); details under [Credits](#-credits) |

---

## 🎯 The problem

> **Our user:** a secondary student (Grade 7 to 12, O Level, A Level, SSC, HSC) with 8+ subjects, a paper school diary and tests coming up.
>
> **Their pain:** homework is scribbled in a diary and forgotten. Notes live in notebooks, chat groups and memory. When a test gets close, nothing tells them **what to study next**.

GrindPal starts from the one thing every student already has: **the diary their school makes them keep**. One photo, and the rest of the study space fills itself in.

---

## 🌙 How a night goes

<img src="docs/readme/loop.svg" alt="Animated progress line through six steps: snap diary, tonight's plan, focus timer, quiz and flashcards, progress and grades, parent sees effort" width="100%" />

```mermaid
flowchart LR
    A["📸 Diary photo<br/>or typed lines"] -->|rules first, AI if messy| B["✅ Student checks<br/>each item"]
    B --> C["🗓️ Tasks with real dates<br/>(from the timetable)"]
    C --> D["🌙 Tonight's plan<br/>due-soon first"]
    D --> E["⏱️ Focus timer<br/>logged as progress"]
    E --> F["🧠 Quiz · flashcards<br/>Teach Pal"]
    F -->|mistakes become weak topics| G["📚 Study space<br/>per subject"]
    G --> H["📈 Progress<br/>predicted grades"]
    H -->|what to study next| D
    H --> I["👪 Parent / teacher<br/>totals only"]
```

Every part feeds the next. Quiz mistakes become weak topics in the subject's Study space, weak topics shape the exam plan and **What to study next**, and focus minutes show up in Progress and in the parent view.

---

## ✅ Everything the guide asks for

<details open>
<summary><b>Level 1 · required</b></summary>

| Guide part | In GrindPal |
|---|---|
| **My Subjects** | **Subjects:** a card per subject with study time, topics, homework and quiz average. Each card opens that subject's **Study space** |
| **My Work** | **My work:** every task grouped Overdue / Today / Tomorrow / This week. Tick done, tick again for not done |
| **My Learning** | **Study:** practice tests, flashcards, notes, Teach Pal, exam technique. **Study space:** past papers, notes, topics and spaced revision per subject |
| **AI Helper** | Diary reader, quiz maker, note summariser, flashcard maker, Ask Pal, Teach Pal, study planner, exam revision plan |
| **3+ screens** | 30+ screens: Today, Tonight, Diary, My work, Focus, Study, Study space, Planner, Subjects, Goals, Progress, Rewards, Friends, Settings, Family… |
| **Understood in under a minute** | A 1-minute tour on first visit, and **Today's goal**, which always shows the one next step |

</details>

<details>
<summary><b>Level 2 · good</b></summary>

| Guide part | In GrindPal |
|---|---|
| **Saved data** | Everything lives in Postgres (Supabase), per account, behind row-level security. AI answers are saved too (**Saved by Pal**) |
| **Personalisation** | The student enters their subjects, timetable, test dates, targets, level and curriculum. Pal's name and voice are theirs to pick. Rules reshape the site around them |
| **Clear design** | The dark "Night Desk" design: one action colour (mint), large type, phone layout with a floating tab bar |
| **Progress view** | Minutes per day and subject, quiz trend, streak, past-paper scores |
| **Grade tracker** | Current marks with a predicted grade (trend line) and "what if my next mark is…" |

</details>

<details>
<summary><b>Level 3 · stretch</b></summary>

| Guide part | In GrindPal |
|---|---|
| **Multiple users** | Student, parent and teacher accounts. The student links an adult with a one-time code; adults see totals only |
| **Charts** | Progress, Family and Planner charts of study habits |
| **Accessibility** | Settings → Display: large text, high contrast, reduce motion |
| **AI features working together** | Diary reader → tasks → tonight's plan → quiz → weak topics → exam plan → what to study next |
| **Hard mode** | Practice test → Hard: harder questions, 25 s per question instead of 60. Switches on by itself in exam mode |
| **Focus mode** | Server-timed focus sessions, counted in Progress and visible to linked parents and teachers |

</details>

---

## 🤖 Where the AI is and how it decides

**Logic first, AI last.** If plain rules can do it, no AI is called. Every suggestion has a **Why this?** button that shows whether rules or AI made it, the steps, and its limits.

| Feature | Rules do | AI does | Saved on the account |
|---|---|---|---|
| **Diary reader** | Clear lines like `Physics: worksheet by Fri`; due dates from the timetable | Messy handwriting and photos | Tasks and exams (after the student ticks them) |
| **Tonight's plan** | Everything: due-soon first, time estimates, revision slots | none | Plan items |
| **What to study next** | Everything: points for a close test, low mastery, overdue work, time behind | none | none (recomputed live) |
| **Quiz maker** | Picks weak topics, marks answers, Hard mode | Writes the questions | Quiz and every attempt |
| **Flashcards** | `term: meaning` lines become cards | Cards from notes or a topic | Card deck |
| **Note summariser** | none | Summary of the student's own notes | On the note |
| **Ask Pal** | Greetings and thanks answered without AI | Explains a topic step by step | **Saved by Pal**, linked to the subject |
| **Teach Pal** | Marks against the student's own notes when it can | Marks the explanation when notes don't cover it | **Saved by Pal** |
| **Exam plan** | Ranks topics by quiz mistakes and coverage | Turns the ranking into a day-by-day plan | **Saved by Pal**, linked to the exam |

```mermaid
flowchart TD
    Q["Student asks for something"] --> R{"Can rules do it?"}
    R -->|yes| OUT["Answer, marked 'rules only, no AI'"]
    R -->|no| C{"Same question before?"}
    C -->|yes| SAVED["Saved answer from this account<br/>(no AI call)"]
    C -->|no| L{"Daily allowance left?"}
    L -->|no| STOP["Friendly 'try tomorrow' message"]
    L -->|yes| P["Add the student profile<br/>(grade, level, next test, style)"]
    P --> AI["Provider chain:<br/>Gemini → Groq<br/>(Cerebras, OpenRouter if keyed)"]
    AI --> S["Save on the account"] --> OUT2["Answer + 'AI can make mistakes'"]
```

**Limits we say out loud:** AI can misread handwriting or write a wrong quiz answer, so the student checks every draft and every live answer is labelled. Grade predictions are a trend line, a guide rather than a promise. Free models can be slow; the app falls back to the next provider or says so.

---

## ✨ Shaped for you: personal rules

GrindPal keeps one picture of each student and lets a few **plain rules** reshape the site. Today shows a **Shaped for you** row; tap any rule to see why it's on.

| Rule | Switches on when | What changes |
|---|---|---|
| 🟠 **Exam mode** | a test is ≤ 7 days away | countdown banner on Today, *What to study next* moves up, practice tests start on Hard, Pal focuses on that test |
| 🧹 **Catch-up first** | 2+ pieces of homework overdue | the backlog comes first, Pal keeps it short |
| 🔥 **Harder questions** | last 3+ quizzes averaged ≥ 80% | practice tests start on Hard, tougher AI quizzes |
| 🪜 **Smaller steps** | last 3+ quizzes averaged < 50% | step-by-step explanations, Normal timing |
| 🧒 **Simpler wording** | Grade 8 or below | short sentences, everyday words |
| 🎓 **A Level / SSC mode** | senior level or Grade 9+ | past papers first, mark-scheme language |

The same profile goes into every AI prompt (facts only, never a name), so Pal's answers fit the student without them repeating themselves.

---

## 🏗️ How it's built

```mermaid
flowchart LR
    subgraph Browser
      UI["Next.js pages<br/>React 19"]
    end
    subgraph Server["Our server (Vercel)"]
      API["78 /api routes<br/>zod · auth · rate limits"]
      RULES["Rules<br/>tonight · next-up · persona"]
      GUARD["AI gate<br/>cache · allowance · save"]
    end
    DB[("Supabase Postgres<br/>RLS on every table")]
    AIs["AI providers"]
    UI -->|"only /api/*"| API
    API --> RULES --> DB
    API --> GUARD --> AIs
    GUARD --> DB
```

| Layer | What we used |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack), React 19, TypeScript, our own CSS design system (Tailwind CSS 4 in a few adapted components), Motion, GSAP ScrollTrigger |
| Backend | Next.js route handlers, zod 4 validation, server-only Supabase client |
| Database | Supabase Postgres + Auth + Storage, 33 migrations, row-level security everywhere, points only awarded in database functions |
| AI | Google Gemini first, Groq as backup (Cerebras and OpenRouter are used only if a key is set), always through our own server |
| Hosting | Vercel |

---

## 🔒 Safety, privacy and honesty

- 🙈 **The browser never talks to the database or the AI.** It only calls our own `/api/*` routes; no keys ship to the browser.
- 🛡️ **Row-level security on every table.** A student can't read anyone else's data or give themselves XP.
- 👪 **Adults see totals only.** Parents and teachers get study time, homework done and test dates through checked database functions; never notes, photos or chats.
- 🧪 **Sample data for the demo.** "Try the demo" signs into a sample student with a nickname, never a real name.
- 📸 **Diary photos are deleted right after reading**, and a daily sweep clears anything left over.
- 🏷️ **Every live AI answer says "AI can make mistakes"**, and AI drafts are checked by the student before saving.
- 💚 **Well-being tips stay simple and safe** and say they aren't medical advice.

---

## 🚀 Run it

```bash
npm install
cp .env.example .env.local     # fill in Supabase, HASH_SALT and at least one AI key
npm run dev                    # http://localhost:3000
```

Apply the database with `npx supabase db push --remote` (or run `supabase/migrations/*.sql` in order), then `supabase/seed/demo.sql` for the sample student.

```bash
npm run check                  # types + lint + rule self-checks
```

---

## 🎬 The 3-minute demo

In short:

1. **Landing:** press **Scan page** and watch Pal read the diary. Then **Try the demo**.
2. **Today:** exam mode is on (Physics in 5 days). Open **Shaped for you** and **What to study next → Why this?**
3. **Diary:** type a clear line (rules, no AI), then a messy one (AI, with the warning).
4. **Tonight → Focus:** start a task; the minutes are logged.
5. **Study:** practice test starts on **Hard** because of exam mode.
6. **Study space → Physics:** past papers, marks, weak topics and **Saved by Pal**.
7. **Progress:** charts and the predicted grade. **Family:** what a parent sees.

---

## 📄 Write-up

Our answers to the six project questions: **[docs/submission/NightDesk_Info_AIH.pdf](docs/submission/NightDesk_Info_AIH.pdf)**.

---

## 🙏 Credits

- **Icons:** [Hugeicons](https://hugeicons.com) free set.
- **Motion components:** [React Bits](https://reactbits.dev) (`src/components/rb/`), [Cult UI](https://www.cult-ui.com) (`src/components/cult/`) and [Magic UI](https://magicui.design) (`src/components/magic/`), all MIT, adapted to our dark theme. Each file names its source.
- **Animation:** [Motion](https://motion.dev) and [GSAP](https://gsap.com).
- **AI disclosure:** Claude Code, an AI coding assistant, wrote and edited a large part of the code (pages, API routes, database migrations, styling). I chose the student and the problem, the diary-scan idea, the logic-first rule and safety rules, and the design direction, and I tested every screen and checked the AI-made sample content. I can explain how each part works, where the AI in the product is and how it decides.
- **AI in the product:** Google Gemini and Groq models, called only from our server.

<div align="center">
<br/>
<sub>Made for school nights. 🌙</sub>
</div>
