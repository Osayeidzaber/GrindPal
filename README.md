<div align="center">

<img src="public/pal/png/icon-256.png" alt="Pal, the GrindPal mascot" width="96" />

# GrindPal

### Messy diary, Calm night.

**Your smart study space.** Snap the homework you scribbled in your school diary. Pal turns it into tonight's plan, keeps you focused, quizzes you on what's weak, and shows a parent the effort without the drama.

Built for **GlenTech Summit I · AI Hackathon** · problem: *"Your Smart Study Space"*

Built solo by **Osayeed Zaber**, Grade 9

![Next.js 16](https://img.shields.io/badge/Next.js-16-0b0b0f?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-0b0b0f?style=for-the-badge&logo=react&logoColor=7fe3d3)
![Supabase](https://img.shields.io/badge/Supabase-RLS%20everywhere-0b0b0f?style=for-the-badge&logo=supabase&logoColor=3ecf8e)
![AI](https://img.shields.io/badge/AI-rules%20first-0b0b0f?style=for-the-badge&logo=googlegemini&logoColor=ff4fa3)
![Tables](https://img.shields.io/badge/Postgres-34%20tables%20%C2%B7%20RLS-0b0b0f?style=for-the-badge&logo=postgresql&logoColor=white)
![Levels](https://img.shields.io/badge/Guide%20levels-1%20%C2%B7%202%20%C2%B7%203-0b0b0f?style=for-the-badge&logoColor=white)

<br/>

<img src="docs/readme/hero.svg" alt="Animated: a scanner sweeps a handwritten diary page and the homework appears as tonight's plan" width="100%" />

</div>

---

## Contents

1. [Who built it and tech stack](#who-built-it-and-tech-stack)
2. [The problem](#the-problem)
3. [System architecture](#system-architecture)
4. [The study loop](#the-study-loop)
5. [Everything the guide asks for](#everything-the-guide-asks-for)
6. [AI pipeline](#ai-pipeline)
7. [Algorithms](#algorithms)
8. [Personal rules](#personal-rules)
9. [Data model](#data-model)
10. [Security model](#security-model)
11. [Project layout](#project-layout)
12. [Run it](#run-it)
13. [Write-up](#write-up)
14. [Credits](#credits)

---

## Who built it and tech stack

| | |
|---|---|
| **Built by** | Osayeed Zaber, Grade 9, solo (product, design, code, testing) |
| **Frontend** | Next.js 16.5 (App Router, Turbopack), React 19.3, TypeScript 5, own CSS design system, Tailwind CSS 4 in a few adapted components, Motion, GSAP |
| **Backend** | 78 Next.js route handlers, zod 4 validation at every boundary, server-only Supabase client |
| **Database** | Supabase Postgres 34 tables, 33 migrations, row-level security on every table, 50+ SQL functions |
| **AI** | Google Gemini (text and vision), Groq as text backup; Cerebras and OpenRouter only if a key is set |
| **Hosting** | Vercel (serverless functions, 60 s max per AI route) |
| **Built with AI help** | Claude Code (AI coding assistant); details under [Credits](#credits) |

---

## The problem

> **User:** a secondary student (Grade 7 to 12, O Level, A Level, SSC, HSC) with 8+ subjects, a paper school diary and tests coming up.
>
> **Pain:** homework is scribbled in a diary and forgotten. Notes live in notebooks, chat groups and memory. When a test gets close, nothing tells them **what to study next**.

GrindPal starts from the one thing every student already has: the diary their school makes them keep. One photo, and the rest of the study space fills itself in.

---

## System architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
      UI["Next.js pages<br/>React 19 client components"]
      SH["shrinkImage()<br/>canvas JPEG, 2000 px max"]
    end
    subgraph Vercel["Vercel serverless"]
      API["78 route handlers<br/>route() + zod parseBody"]
      AUTH["requireStudent /<br/>requireGuardian"]
      RULES["Rule engines<br/>precheck, tonight, next-up,<br/>exam-plan, BKT, FSRS"]
      GUARD["withAI()<br/>cache, allowance, save"]
      LLM["generateJson()<br/>provider chain + schema repair"]
    end
    DB[("Supabase Postgres<br/>RLS + security definer fns")]
    ST[("Supabase Storage<br/>uploads, swept daily")]
    AI["Gemini, Groq"]
    UI --> SH --> API
    UI -->|"only /api/*"| API
    API --> AUTH --> DB
    API --> RULES --> DB
    API --> GUARD --> LLM --> AI
    GUARD --> DB
    API --> ST
```

**One rule shapes the whole design:** the browser never talks to the database or an AI provider. There is no browser Supabase client and no `NEXT_PUBLIC_SUPABASE_*` key. Every request goes through our own `/api/*` route, which validates input with zod, checks the session and role, and only then touches data.

### Request lifecycle (an AI feature)

```mermaid
sequenceDiagram
    participant B as Browser
    participant R as route()
    participant G as withAI()
    participant C as ai_cache
    participant Q as consume_ai_call()
    participant M as Model chain
    B->>R: POST /api/... (FormData or JSON)
    R->>R: zod parse, requireStudent()
    R->>R: rules first (precheck)
    alt rules can answer
        R-->>B: result, labelled "no AI"
    else needs AI
        R->>G: feature, input, run()
        G->>C: sha256(feature:v1:persona:input)
        alt cache hit
            C-->>G: saved result
        else cache miss
            G->>Q: allowance (40/day, 4 s gap)
            Q-->>G: ok or 429
            G->>M: Gemini, then Groq, max 3 calls, 55 s budget
            M-->>G: JSON validated by zod
            G->>C: upsert result
        end
        G-->>R: result, cached flag
        R-->>B: result + "AI can make mistakes"
    end
```

---

## The study loop

<img src="docs/readme/loop.svg" alt="Animated progress line through six steps: snap diary, tonight's plan, focus timer, quiz and flashcards, progress and grades, parent sees effort" width="100%" />

```mermaid
flowchart LR
    A["Diary photo<br/>or typed lines"] -->|rules first, AI if messy| B["Student ticks<br/>each draft item"]
    B --> C["Tasks with real dates<br/>from the timetable"]
    C --> D["Tonight's plan<br/>due-soon first"]
    D --> E["Focus timer<br/>server-timed"]
    E --> F["Quiz, flashcards,<br/>Teach Pal"]
    F -->|wrong answers| G["Weak topics<br/>BKT mastery per chapter"]
    G --> H["Exam plan and<br/>What to study next"]
    H --> D
    F --> I["Progress, predicted grades"]
    I --> J["Parent or teacher<br/>totals only"]
```

Every part feeds the next: quiz mistakes update chapter mastery, mastery ranks the exam plan and **What to study next**, and focus minutes appear in Progress and in the parent view. No feature needs the student to type the same thing twice.

---

## Everything the guide asks for

<details open>
<summary><b>Level 1: required</b></summary>

| Guide part | In GrindPal |
|---|---|
| **My Subjects** | **Subjects:** a card per subject with study time, topics, homework and quiz average. Each card opens that subject's **Study space** |
| **My Work** | **My work:** tasks grouped Overdue / Today / Tomorrow / This week. Tick done, tick again to undo |
| **My Learning** | **Study:** practice tests, flashcards, notes, Teach Pal. **Study space:** syllabus chapters, past papers, notes and spaced revision per subject |
| **AI Helper** | Diary reader, quiz maker, note scanner (up to 6 photos), summariser, flashcard maker, Ask Pal, Teach Pal, exam plan |
| **3+ screens** | 30+ screens: Today, Tonight, Diary, My work, Focus, Study, Study space, Planner, Subjects, Goals, Progress, Play, Friends, Settings, Family |
| **Understood in under a minute** | A 1-minute tour on first visit, and **Today's goal**, which always shows one next step |

</details>

<details>
<summary><b>Level 2: good</b></summary>

| Guide part | In GrindPal |
|---|---|
| **Saved data** | Postgres per account, behind row-level security. AI answers are saved too (**Saved by Pal**) |
| **Personalisation** | Subjects, timetable, test dates, targets, level and curriculum feed a persona; six rules reshape the app around it |
| **Clear design** | "Night Desk" design system: one action colour (mint), large type, phone layout with a floating tab bar |
| **Progress view** | Minutes per day and subject, quiz trend, streak, past-paper scores |
| **Grade tracker** | Current marks with a predicted grade (least-squares trend) and "what if my next mark is" |

</details>

<details>
<summary><b>Level 3: stretch</b></summary>

| Guide part | In GrindPal |
|---|---|
| **Multiple users** | Student, parent and teacher roles. A one-time link code connects an adult; adults read only through `guardian_student_view()` |
| **Charts** | Progress, Family and Planner charts of study habits |
| **Accessibility** | Large text, high contrast, reduce motion (also respects `prefers-reduced-motion`) |
| **AI features working together** | Diary reader, tasks, tonight's plan, quiz, weak topics, exam plan, what to study next |
| **Hard mode** | Harder questions, 25 s per question instead of 60. Switches on by itself in exam mode |
| **Focus mode** | Server-timed sessions (`start_focus` / `stop_focus`), counted in Progress and visible to linked adults |

</details>

---

## AI pipeline

**Logic first, AI last.** If plain rules can do it, no AI is called. Every suggestion has a **Why this?** panel that says whether rules or AI made it.

| Feature | Rules do | AI does | Model path |
|---|---|---|---|
| **Diary reader** | `Subject: task by Fri` lines, due dates from the timetable (`parseDiary`) | Messy lines and photos | Vision: Gemini Flash Lite, then Flash |
| **Tonight's plan** | Everything: due-soon first, time estimates, revision slots | none | none |
| **What to study next** | Everything: weighted score below | none | none |
| **Quiz maker** | Picks weak topics, marks answers, Hard mode timing | Writes the questions | Text: Gemini, then Groq |
| **Flashcards** | `term: meaning` lines become cards (`cardsFromPairs`) | Cards from notes, photos or a topic | Text or vision |
| **Note scanner** | Shrinks photos in the browser, checks size and type | 1 to 6 pages into one clean note, key points, cards | Vision |
| **Ask Pal** | Greetings and thanks answered without AI | Step-by-step explanation | Text |
| **Teach Pal** | Marks against the student's own notes when it can (`teach-check`) | Marks the explanation when notes don't cover it | Text |
| **Exam plan** | Ranks topics weakest first (`rankTopics`), readiness score | Turns the ranking into a day-by-day plan | Text |

### Guard and fallback

```mermaid
stateDiagram-v2
    [*] --> Rules
    Rules --> Done: rules answered
    Rules --> Cache: needs AI
    Cache --> Done: hit (same sha256 key)
    Cache --> Allowance: miss
    Allowance --> Refused: 40 calls today or under 4 s gap
    Allowance --> Model1: ok
    Model1 --> Validate: reply
    Model1 --> Model2: 5xx or 20 s timeout
    Model2 --> Validate: reply
    Validate --> Repair: zod error
    Repair --> Validate: corrected JSON (max 3 calls)
    Validate --> Saved: valid
    Saved --> Done
    Refused --> [*]
    Done --> [*]
```

- **Cache key:** `sha256(feature + ":v1:" + personaKey + input)`, so a repeated question costs nothing.
- **Allowance:** 40 AI calls per account per day and a 4-second gap, enforced in SQL (`consume_ai_call`), refunded if the call fails (`refund_ai_call`).
- **Schema repair:** every reply is parsed against a zod schema; on a mismatch the model gets the exact zod issues and one chance to fix them.
- **Budget:** 20 s per model, 55 s per request, inside Vercel's 60 s function limit.
- **Personalisation:** `personalise(messages, persona.brief)` adds grade, level, next test and style, never the student's name.
- **Logging:** each call writes `ai_events` (feature, outcome, tokens) for the usage view.

**Limits we say out loud:** AI can misread handwriting or write a wrong quiz answer, so the student checks every draft and every live answer is labelled. Grade predictions are a trend, not a promise.

---

## Algorithms

### What to study next (rules only)

Each subject gets a score; the highest one is suggested first, and **Why this?** shows each part.

$$
\text{score} = \underbrace{5\,(15 - d)}_{\text{test in } d \le 14 \text{ days}} + \underbrace{0.5\,(100 - m)}_{\text{mastery } m\,\%} + \underbrace{15\,o}_{o \text{ overdue tasks}} + \underbrace{30\,b}_{\text{share of weekly target behind}}
$$

### Chapter mastery: Bayesian Knowledge Tracing

Each chapter is a hidden skill, known or not (Corbett and Anderson, 1994). Every answered question is a noisy observation; the probability is updated by Bayes' rule, then the student may learn it before the next question.

$$
P(L \mid \text{correct}) = \frac{P(L)(1 - s)}{P(L)(1 - s) + (1 - P(L))\,g}
\qquad
P(L \mid \text{wrong}) = \frac{P(L)\,s}{P(L)\,s + (1 - P(L))(1 - g)}
$$

$$
P(L_{n+1}) = P(L \mid \text{obs}) + \bigl(1 - P(L \mid \text{obs})\bigr)\,t
$$

with prior $P(L_0) = 0.3$, learn rate $t = 0.15$, slip $s = 0.1$ and guess $g = 0.25$ (four-option questions). Evidence comes from quizzes and past-paper marks, oldest first (`src/lib/bkt.ts`).

### Flashcard scheduling: FSRS-4.5

Each card carries a stability $S$ (days until recall falls to 90%) and difficulty $D \in [1, 10]$. Recall decays as a power law, and the next review is set for when it reaches the 90% target:

$$
R(t) = \left(1 + \frac{19}{81}\cdot\frac{t}{S}\right)^{-0.5}
\qquad
I = \frac{S}{19/81}\left(0.9^{-2} - 1\right)
$$

using the 17 published FSRS-4.5 weights (`src/lib/fsrs.ts`), with two buttons: Again and Good.

### Exam topic ranking and readiness

$$
\text{topic score} = 3w + \begin{cases} 2 & \text{not started} \\ 1 & \text{in progress} \\ 0 & \text{covered} \end{cases}
\qquad
\text{readiness} = 50\% \cdot \text{read} + 50\% \cdot \text{tested mastery}
$$

where $w$ is the number of quiz mistakes on that topic. The AI only writes the schedule around this ranking; it does not choose the order.

### Self-checks

Ten rule modules ship with assert-based self-checks (`src/lib/*.check.ts`: BKT, FSRS, diary parser, exam plan, tonight, nudges, teach-check, note matching, math splitting, balance), run by `npm run check`.

---

## Personal rules

One profile per student; six plain rules reshape the app. Today shows a **Shaped for you** row, and each rule explains why it is on.

| Rule | Switches on when | What changes |
|---|---|---|
| **Exam mode** | a test is 7 days away or less | countdown on Today, What to study next moves up, practice tests start on Hard |
| **Catch-up first** | 2 or more tasks overdue | the backlog comes first, Pal keeps it short |
| **Harder questions** | last 3+ quizzes averaged 80% or more | Hard by default, tougher AI quizzes |
| **Smaller steps** | last 3+ quizzes averaged under 50% | step-by-step explanations, normal timing |
| **Simpler wording** | Grade 8 or below | short sentences, everyday words |
| **A Level / SSC mode** | senior level or Grade 9+ | past papers first, mark-scheme language |

The same profile goes into every AI prompt as facts only, so answers fit the student without them repeating themselves.

---

## Data model

```mermaid
erDiagram
    profiles ||--o{ subjects : has
    profiles ||--o{ tasks : has
    profiles ||--o{ exams : has
    profiles ||--o{ focus_sessions : logs
    profiles ||--o{ guardian_links : "linked to adults"
    subjects ||--o{ syllabus_topics : "chapters"
    subjects ||--o{ notes : has
    subjects ||--o{ flashcards : has
    subjects ||--o{ quizzes : has
    subjects ||--o{ past_papers : has
    subjects ||--o{ assessments : "marks"
    quizzes ||--o{ quiz_attempts : "answered in"
    tasks }o--|| subjects : "for"
    exams }o--|| subjects : "for"
    profiles ||--o{ ai_cache : "saved answers"
    profiles ||--o{ ai_events : "usage log"
    profiles ||--o{ xp_events : "earned by triggers"
```

34 tables in total, including timetable slots, goals, friendships, rewards (`xp_events`, `inventory`, `purchases`) and rate limits. Points, coins and rewards are written only by triggers and `security definer` functions (`award_xp`, `reward_quiz`, `reward_focus`), so a student can't award themselves.

---

## Security model

```mermaid
flowchart TD
    A["Browser"] -->|"HTTPS, /api/* only"| B["route(): zod schema,<br/>size and file-type checks"]
    B --> C["requireStudent / requireGuardian<br/>session + role"]
    C --> D["Server Supabase client<br/>user's JWT"]
    D --> E{"Row-level security<br/>on every table"}
    E -->|own rows| F["Student data"]
    E -->|"guardian_student_view()"| G["Totals only for linked adults"]
    E -->|"security definer fns"| H["Points, coins, rewards"]
```

- **No keys in the browser.** Supabase and AI keys live only on the server.
- **Validated at the boundary.** Every route parses its body with zod; uploads are checked by magic bytes (JPEG, PNG, WEBP, PDF), not file names.
- **Adults see totals only.** Study time, tasks done and test dates through `my_students()` and `guardian_student_view()`; never notes, photos or chats.
- **Rate limits in SQL.** `hit_rate_limit()` for sensitive routes, `consume_ai_call()` for AI.
- **Uploads are temporary.** Diary photos are deleted after reading, and a daily sweep (`orphan_upload_paths`) clears leftovers.
- **Demo data is sample data.** "Try the demo" copies a sample student with a nickname; copies delete themselves after a day (`cleanup_demo_copies`).

---

## Project layout

```text
src/
  app/
    (app)/            student screens: dashboard, study, work, progress, settings ...
    api/              78 route handlers, one folder per resource
    page.tsx          landing page
  components/gp/      GrindPal UI components (why-this, chapters, flashcard-maker ...)
  lib/
    ai/               guard.ts (withAI), openrouter.ts (generateJson), precheck.ts, schemas.ts
    bkt.ts fsrs.ts    learning models, with *.check.ts self-checks
    exam-plan.ts tonight.ts persona.ts shrink.ts ...
supabase/
  migrations/         33 SQL migrations: tables, RLS policies, functions, triggers
  seed/demo.sql       the sample student
```

---

## Run it

```bash
npm install
cp .env.example .env.local     # fill in Supabase, HASH_SALT and at least one AI key
npm run dev                    # http://localhost:3000
npm run check                  # types + lint + rule self-checks
```

Apply the database with `npx supabase db push --remote` (or run `supabase/migrations/*.sql` in order), then `supabase/seed/demo.sql` for the sample student.

---

## Write-up

My answers to the six project questions: **[docs/submission/OsayeedZaber_Info_AIH.pdf](docs/submission/OsayeedZaber_Info_AIH.pdf)**.

---

## Credits

- **Icons:** [Hugeicons](https://hugeicons.com) free set.
- **Motion components:** [React Bits](https://reactbits.dev) (`src/components/rb/`), [Cult UI](https://www.cult-ui.com) (`src/components/cult/`) and [Magic UI](https://magicui.design) (`src/components/magic/`), all MIT, adapted to the dark theme. Each file names its source.
- **Animation:** [Motion](https://motion.dev) and [GSAP](https://gsap.com).
- **Algorithms:** Bayesian Knowledge Tracing (Corbett and Anderson, 1994); FSRS-4.5 (open-spaced-repetition).
- **AI disclosure:** Claude Code, an AI coding assistant, wrote and edited a large part of the code (pages, API routes, database migrations, styling). I chose the student and the problem, the diary-scan idea, the logic-first and safety rules, and the design direction, and I tested every screen and checked the AI-made sample content. I can explain how each part works, where the AI in the product is and how it decides.
- **AI in the product:** Google Gemini and Groq models, called only from our server.

<div align="center">
<br/>
<sub>Made for school nights.</sub>
</div>
