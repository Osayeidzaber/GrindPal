# GrindPal backend

One Next.js app on Vercel: pages in `src/app/...`, API in `src/app/api/...`.
Database/auth/storage: Supabase. AI: Gemini first, then Groq, Cerebras, and OpenRouter's free pool last (any OpenAI-compatible provider: one line in `src/lib/env.ts`). **Students own the data; parents and teachers sign up too but see a linked student's totals only, through `/api/family`.**

## Architecture at a glance

**Topology:** a backend-for-frontend (BFF). 78 Next.js route handlers sit on Vercel serverless functions between a browser that has no credentials and a Postgres database (Supabase) that rejects any row its policies don't allow. The client has zero direct paths to the database or to any LLM provider: CSP `connect-src 'self'`, and no `NEXT_PUBLIC_SUPABASE_*` exists.

**Defence in depth: a request has to pass five layers before it touches a row**

| # | Layer | Enforced by | Rejects |
|---|---|---|---|
| 1 | Edge proxy | `src/proxy.ts` | Cross-origin writes (Origin ≠ Host → 403), unauthenticated page loads; rotates the JWT once per navigation, never on prefetch (no refresh-token reuse, which Supabase treats as theft) |
| 2 | Route envelope | `route()` in `src/lib/api.ts` | Any unhandled exception becomes an opaque 500; internals go to server logs only; every response `Cache-Control: private, no-store` |
| 3 | Input boundary | `parseBody()` + zod | Bodies > 100 KB (413), non-JSON, schema violations; strips C0/C1 control chars, zero-width and bidi-override code points (Trojan Source) before validation |
| 4 | Authorization | `requireUser` / `requireStudent` / `requireGuardian`, `assertOwned()` | Wrong role, foreign-key ids that belong to another user (IDOR) |
| 5 | Database | Row Level Security (50 policies), `security definer` functions (in 20 of 32 migrations), each with a fixed `search_path` so they can't be hijacked by search-path injection | Any read or write outside `auth.uid()`, even if layers 1–4 had a bug |

**Integrity guarantees: the server is the only source of truth**
- **Points, coins and rewards are not writable from the API.** Only 13 triggers and `security definer` functions mint them. Claims are re-derived on the server, HMAC-SHA256-signed with `CLAIM_SECRET` over `user|source|ref|xp|coins` (`src/lib/game/claim.ts`), and `claim_reward` rejects unsigned or tampered claims. Shop purchases (`buy_item`) take a per-user `pg_advisory_xact_lock` and recompute level from the XP ledger, so concurrent double-spends serialize and a client-sent level is never trusted.
- **Focus time comes from the database clock** (`start_focus` / `stop_focus`), never from a client timestamp.
- **Quiz answer keys never leave the server** before submit; scoring happens in a DB function.
- **AI quota is a row-locked state machine:** `consume_ai_call` takes `SELECT … FOR UPDATE` on today's `ai_usage` row and returns `ok | daily_limit | too_fast | unauthenticated`. Parallel requests can't race past the limit. Failed calls are refunded (`refund_ai_call`).

**AI pipeline (`withAI`, `src/lib/ai/guard.ts`)**
`request → SHA-256 content-addressed cache (feature + version + persona + input) → atomic quota → provider chain (Gemini → Groq → Cerebras → OpenRouter, max 3 upstream calls including JSON-repair retries) → token metering via AsyncLocalStorage → ai_events telemetry → cache write`. Plain rules handle anything they can (tonight's plan, grades, readiness, progress) with **no AI calls**.

**Privacy by construction:** IPs and emails are kept only as salted SHA-256 hashes (rate-limit keys). Uploaded photos are checked by their file bytes, stored privately per user and **deleted right after they're read**. OAuth sign-up copies no real names. Adults see student data only through `my_students()` / `guardian_student_view()`.

## End-to-end request lifecycle

A worked trace of one AI call, `POST /api/explain`, from click to row. Every other route follows the same path minus the AI steps.

```
Browser                Vercel edge           Route handler (Node)                 Supabase (Postgres + Auth)      LLM providers
───────                ───────────           ────────────────────                 ──────────────────────────      ─────────────
api('/api/explain') ─▶ proxy.ts
                       ├ Origin == Host? ─✗─▶ 403
                       ├ getClaims(): verify JWT, rotate if expiring ───────────▶ Auth
                       └ next() ──────────▶ route(handler)
                                            ├ requireStudent() ─────────────────▶ profiles (RLS: id = auth.uid())
                                            ├ parseBody(zod): ≤100 KB, sanitised
                                            ├ loadPersona() + personalise()
                                            └ withAI(feature, input, run)
                                              ├ sha256(feature:v1:persona:input) ▶ ai_cache hit? ──▶ return { cached: true }
                                              ├ rpc consume_ai_call ────────────▶ SELECT … FOR UPDATE on ai_usage
                                              ├ generateJson(schema) ───────────────────────────────────────────────▶ Gemini
                                              │   ├ 4xx/5xx → next provider ────────────────────────────────────────▶ Groq / Cerebras / OpenRouter
                                              │   └ invalid JSON → 1 repair turn (zod issues fed back to the model)
                                              ├ insert ai_events (tokens via AsyncLocalStorage)
                                              ├ upsert ai_cache · insert ai_saved
                                              └ on throw: rpc refund_ai_call
◀── 200 { answer, disclaimer } · Cache-Control: private, no-store
```

### 1. Client transport (`src/lib/client.ts`)
- Pages never call `fetch` directly. `api()` / `useApi()` is the only client transport.
- **Request coalescing:** identical in-flight writes (same method + path + body) share one Promise, so a double-click can't save twice.
- **Idempotency-aware retry:** only safe reads (GET or `read: true`) retry, once, after 700 ms, and only on 502/503/504 or a network error. Writes never retry.
- **Timeouts per class:** 20 s for reads, 75 s for AI/photo writes (`AbortSignal.timeout`).
- **Silent session recovery:** a 401 on a non-auth route triggers one session refresh, then the request is replayed.

### 2. Edge proxy (`src/proxy.ts`, Next 16's replacement for middleware)
- **CSRF:** rejects any non-GET/HEAD/OPTIONS `/api/*` request whose `Origin` host differs from `Host`, or that has no `Origin`.
- **Session rotation:** `@supabase/ssr` `getClaims()` verifies the JWT and refreshes it when it is near expiry, writing an `httpOnly; SameSite=Lax; Secure` cookie (`gp_session`).
- **Prefetch bypass:** requests marked `next-router-prefetch` / `Sec-Purpose: prefetch` skip the refresh. A burst of prefetches reusing one refresh token would trip Supabase's refresh-token-reuse detection and revoke the whole session.
- **Role routing:** students are kept out of `/family`, adults are kept inside it. This is a routing hint only; the database role is what's enforced.
- **Demo isolation:** anonymous/demo sessions are signed out with `scope: "local"` when the visitor leaves, so other demo users stay signed in.

### 3. Route envelope (`route()` in `src/lib/api.ts`)
- A higher-order function wraps every handler: `HttpError` / `AIError` map to `{ error }` with their status; anything else becomes a generic 500 and the stack goes to the server log only (no information disclosure).
- `unstable_rethrow` lets Next's internal control-flow signals through.
- Every response gets `Cache-Control: private, no-store`, so no CDN or shared cache can hold one user's data.

### 4. Input boundary (`parseBody`, `idParam`)
- `Content-Length` > 100 KB → 413 before the body is read.
- `clean()` walks the JSON tree: NFC-normalises strings and strips C0/C1 controls, zero-width characters and bidi overrides (U+202A–U+202E, the "Trojan Source" class).
- zod `safeParse`; errors are turned into human field messages, never zod internals.
- Path ids must be UUIDs (`idParam`), so no malformed id reaches a PostgREST filter.

### 5. AuthN/AuthZ
- `requireUser` → `requireStudent` / `requireGuardian` load `profiles.role` from the database (never from the JWT's user metadata).
- `assertOwned(db, table, userId, ids)`: foreign keys prove a row exists, not that it's yours. Every linked id (subject, note, task…) is checked against `user_id` in one `IN` query: an IDOR guard.
- Parents/teachers read through `my_students()` / `guardian_student_view()`: `security definer` functions that join the guardian link table, so adults never get table-level access to a student's rows.

### 6. Supabase: how we use it
- **One client, server-only** (`src/lib/supabase/server.ts`, marked `import "server-only"` so a build fails if a page imports it). It's built per request from the user's cookie with the **publishable** key, so every query runs **as the user** and Postgres RLS applies. The secret (service-role) key is used in only two routes, sign-up and forgot-password (`src/lib/supabase/admin.ts`), and never reaches the browser.
- **PostgREST** for CRUD (`db.from(...).select/insert/update`), always also filtered by `user_id` (belt and braces with RLS).
- **RPC** (`db.rpc(...)`) for anything that must be atomic or trusted: `consume_ai_call`, `refund_ai_call`, `hit_rate_limit`, `claim_reward`, `buy_item`, `start_focus` / `stop_focus`, quiz submit.
- **Triggers** mint XP/coins and keep `status` ↔ `percent_read` in sync, so the API has no code path that writes a balance.
- **Views** pre-aggregate (`topic_minutes` sums focus sessions + study logs per chapter).
- **Auth**: email/password, Google ID-token sign-in (nonce-bound, `signInWithIdToken`, so the consent screen never shows the Supabase domain), Discord OAuth (PKCE callback at `/auth/callback`).
- **Storage**: private per-user buckets. Images are identified by their magic bytes (JPEG `FF D8 FF`, PNG `89 50 4E 47…`), never by file name or browser MIME type. Scan photos (timetable, syllabus, diary) are deleted after they're read; study papers the student uploads are kept and removed with the paper.
- **Migrations**: 33 ordered SQL files in `supabase/migrations/`, append-only (an applied migration is never edited).

### 7. Rate limiting & abuse control
- `hit_rate_limit(key, max, window)`: a fixed-window counter in Postgres, so it holds across every serverless instance (in-memory limits don't on Vercel). Keys are `sha256(HASH_SALT + ip|email)`, so no raw PII is stored.
- Client IP: `x-real-ip` (set by Vercel) first. For `x-forwarded-for` the **last** hop is taken, because the first can be spoofed.
- Fails open on a DB error (availability over lockout). The AI quota, by contrast, fails **closed** (503).

### 8. LLM gateway (`src/lib/ai/openrouter.ts`, `src/lib/env.ts`)
- **Provider-agnostic:** every provider speaks the OpenAI Chat Completions wire format. The chain is a config string (`provider:model,…`, overridable with `AI_TEXT_MODELS` / `AI_VISION_MODELS`); a provider without a key is dropped at boot.
- **Structured output:** `response_format: json_object`, then `extractJson` (strips ```json fences, falls back to the outermost `{…}` / `[…]`), then a **zod schema**. Unvalidated model output is never returned.
- **Self-repair loop:** on a schema miss, the model gets its own reply plus the first four zod issues and must answer with corrected JSON.
- **Failover:** an upstream non-2xx moves to the next provider with the original prompt. A hard budget of `MAX_CALLS = 3` covers tries, repairs and failovers together, under a shared 55 s `AbortSignal`.
- **Persona injection:** `personalise(messages, brief)` adds a rule-derived student profile (`loadPersona`: exam mode, age band, behind/strong/struggling) to the system prompt, and the persona key is part of the cache key.
- **Token accounting:** `AsyncLocalStorage` carries a per-request meter through every nested `fetch`, so tokens are attributed to the feature without threading a parameter through every call.

## Learning engine: the algorithms (no AI, deterministic, self-checked)

The "rules first" principle doesn't mean naive rules. The study logic runs on published learning-science models, all as pure TypeScript with assertion-based self-checks (`npm run test:rules`).

### Bayesian Knowledge Tracing: chapter mastery (`src/lib/bkt.ts`)
A hidden Markov model per chapter (Corbett & Anderson, 1994). The latent state is *known / not known*; every answered question is a noisy emission.
- Parameters: prior `P(L₀)=0.3`, learn `P(T)=0.15`, slip `P(S)=0.1`, guess `P(G)=0.25` (4-option MCQ).
- Posterior after a correct answer: `P(L)·(1−S) / [P(L)·(1−S) + (1−P(L))·G]`; after a wrong one: `P(L)·S / [P(L)·S + (1−P(L))·(1−G)]`. Then the learning transition: `P(L') = post + (1−post)·T`.
- Evidence comes from every quiz attempt on the chapter and every past-paper mark lost on it, replayed **in chronological order**, so a student who recovers after a bad test scores higher than one who slips after a good one (asserted in `bkt.check.ts`).
- Output `mastery = round(100·P(L))` feeds exam readiness, the weakest-chapter picker (`chaptersToRevise`), Next-up and tonight's revision blocks: one model, five screens.

### FSRS-4.5: flashcard scheduling (`src/lib/fsrs.ts`)
The Free Spaced Repetition Scheduler, the algorithm behind modern Anki. It replaces fixed Leitner boxes with a per-card memory model.
- State: **stability** `S` (days until recall probability drops to 90%) and **difficulty** `D ∈ [1,10]`, plus `last_reviewed`.
- Forgetting curve (power law): `R(t) = (1 + (19/81)·t/S)^−0.5`. The next interval is solved for `R = 0.9`, which gives `t = S`.
- Successful recall: `S' = S·(e^{w₈}·(11−D)·S^{−w₉}·(e^{w₁₀(1−R)}−1) + 1)`. Reviewing late (low R) and still knowing it grows S more: a desirable difficulty.
- Lapse: `S' = min(S, w₁₁·D^{−w₁₂}·((S+1)^{w₁₃}−1)·e^{w₁₄(1−R)})`. Difficulty mean-reverts toward `D₀(Good)`.
- 17 published default weights `w₀…w₁₆`. Migration `20270103000000_flashcards_fsrs.sql` seeds existing Leitner cards with `S` = their box's gap.

### Tonight's scheduler: pressure ranking + interleaving (`orderTonight`, `src/lib/tonight.ts`)
- **Pressure** = minutes of work still owed ÷ (days left + 1): a least-laxity *rate*, so a 60-minute task due tomorrow outranks a 10-minute one due today only when it should.
- Tasks are scaled by priority (×1.5 / ×1 / ×0.75). Revision blocks are scaled by exam weight × `(1 − mastery)` from BKT, so a weak chapter before an exam rises; a mastered one sinks.
- Overdue work is a strict higher tier (`1e6 + days overdue`).
- **Interleaving constraint:** if the next pick repeats the previous subject and another subject is within 80% of its pressure, the other subject goes first: mixed practice beats blocked practice (Rohrer & Taylor, 2007). Work due today or overdue is never pushed back for this.
- Greedy O(n²) over ≤ ~60 jobs; then time slots are laid out from the student's `study_start` with 10-minute breaks.

## What makes this backend different
- **Zero-trust browser.** Most student apps ship a Firebase/Supabase key to the client and hope the rules are right. Here the browser holds nothing but an httpOnly cookie; the database is unreachable from it.
- **Security at the data layer, not in UI code.** Balances, scores, timers and quotas are computed inside Postgres (triggers, `security definer` RPCs, row locks), so a compromised route still can't mint points.
- **AI as a metered, cached, validated dependency,** not a raw API call: content-addressed cache, atomic quota with refunds, schema-validated output with self-repair, multi-provider failover, per-feature token telemetry.
- **Rules first, then AI.** Planning, mastery, scheduling and readiness run on deterministic, explainable models (BKT, FSRS, least-laxity) at zero AI cost; AI is used where language is the task (explanations, scans, summaries).

## Setup

1. Create a Supabase project. Apply every file in `supabase/migrations/` in name order (`npx supabase db push`).
2. Supabase → Authentication → URL Configuration: Site URL = your Vercel URL.
3. Supabase → Authentication → Email Templates: point links at OUR domain so users never see the provider:
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/setup`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
4. `.env.example` → `.env.local`; add the same variables in Vercel. None are `NEXT_PUBLIC_`.
5. `npm run dev`

## Security model

- **The browser only talks to `/api/*` on our own domain.** No database client, URL or key is shipped to the browser
  (checked: the built browser bundle contains no provider names). CSP `connect-src 'self'` enforces it.
- Session lives in an `httpOnly`, `SameSite=Lax` cookie named `gp_session`.
- `src/proxy.ts`: refreshes the session, redirects logged-out users to `/login`, and **rejects cross-site POST/PATCH/DELETE** to the API (CSRF).
- Every route: input validated with zod, size-limited, errors are generic (details only in server logs).
- Database: Row Level Security on every table (each user sees only their own rows), and the API also filters by `user_id`
  and checks that linked ids (subject, note, task) belong to the user.
- Quiz answers never leave the server before submit; scores are computed and written only by the database function.
- Focus time comes from the database clock (`start_focus` / `stop_focus`), so it can't be faked.
- Rate limits (stored in the DB, work across Vercel instances): sign-up 5/hour/IP, login 20/15 min/IP + 8/15 min/email,
  password reset 5/hour/IP, uploads 30/hour/user. IPs/emails are stored only as salted hashes.
- Photos: type checked by file bytes (JPG/PNG/WEBP, max 5 MB), stored privately per user, and **deleted right after they're read**.
- Security headers: CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy; `X-Powered-By` removed.

## Keeping AI calls low

All AI goes through `withAI` (`src/lib/ai/guard.ts`):
1. **Cache:** same feature + same input → saved answer, no call (scans by photo hash, diary by text+date, summaries/flashcards by note hash, chat by message).
2. **Allowance:** `AI_DAILY_LIMIT` calls per user per day (default 40) and `AI_MIN_GAP_SECONDS` between calls (default 4).
3. **Max 3 HTTP calls per request:** tries, repairs (bad JSON) and fallbacks to the next provider (busy, down, bad key) together. Providers without a key are skipped.
4. Tonight's plan, grades, progress and goals use plain rules: **no AI at all**.

`GET /api/me` returns `ai.usedToday` / `ai.dailyLimit` for the UI. `GET /api/ai/usage` returns the last 30 days per feature: `{ total, features: [{ feature, calls, cached, failed, tokens }] }`.

## API (all JSON; errors are `{ error }`; everything except auth needs a logged-in user)

### Account
| Route | Body / query | Notes |
|---|---|---|
| `POST /api/auth/signup` | `{ email, password, nickname, grade? }` | `{ needsEmailConfirmation }` |
| `POST /api/auth/login` | `{ email, password }` | sets the session cookie |
| `POST /api/auth/logout` | n/a | |
| `POST /api/auth/forgot` | `{ email }` | same reply whether or not the account exists |
| `POST /api/auth/reset` | `{ password }` | after opening the reset link |
| `POST /api/auth/google` | `{ credential, nonce }` | Google ID token from Google's own button + the raw nonce; returns `{ profile, next }` (`/setup` on first login) |
| `GET /auth/oauth?provider=discord&next=/home` | link, not fetch | **Continue with Discord**: use a plain `<a href>` |
| `GET /auth/callback` | from Discord | sets the session; first login goes to `/setup` |

**Google login** never redirects through Supabase, so Google's screen says *GrindPal*, not the database address:
1. Google Cloud Console → OAuth consent screen: app name **GrindPal**, logo, your email.
2. Credentials → OAuth client ID (Web). **Authorized JavaScript origins:** `http://localhost:3000` and your deployed site. Put the Client ID in `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
3. Supabase → Authentication → Sign In / Providers → Google: enable it and add the same Client ID under **Client IDs** (no secret needed for this flow).
4. Page side: load `https://accounts.google.com/gsi/client`, make a random nonce, pass `sha256(nonce)` (hex) to `google.accounts.id.initialize({ client_id, nonce, callback })`, then POST `{ credential, nonce }` (raw nonce) here.

**Discord login:** discord.com/developers/applications → New Application (name it GrindPal: that's what Discord's screen shows) → OAuth2 → add Supabase's Discord callback URL as a redirect → paste Client ID + Secret into Supabase → Providers → Discord. Then Supabase → Authentication → URL Configuration → add `http://localhost:3000/auth/callback` and `https://<site>/auth/callback` to **Redirect URLs**.
New Google/Discord users get the nickname "Student" (real names are not copied: hackathon privacy rule) and pick a nickname in `/setup`.
| `GET /api/me` · `PATCH /api/me` | `{ nickname, grade, timezone, study_start, large_text, high_contrast, reduce_motion, theme }` | profile + **accessibility settings** |

### Setup: scan syllabus & timetable
| Route | Body | Returns |
|---|---|---|
| `POST /api/uploads` | multipart: `file`, `kind` = timetable \| syllabus \| diary | `{ upload: { id } }` |
| `POST /api/scan` | `{ uploadId }` | `{ report, draft }`. **`report`** = `status` (complete \| check \| retake), `summary`, `read[]` (what was read), `notRead[]` ({what, why}: what couldn't be read), `needsCheck[]` (unclear cells, missing days, no end times). |
| `POST /api/setup` | `{ mode, subjects?, timetable[], syllabus[], profile? }` | saves the checked draft |

### My Subjects
`GET/POST /api/subjects` (GET includes topics, % covered, open tasks, timetable slots) · `PATCH/DELETE /api/subjects/:id` (`name, color, icon, position, target_percent`) · `PATCH/DELETE /api/topics/:id` (`status: not_started|in_progress|covered`)

### Chapters (syllabus → progress)
| Route | Body / query | Returns |
|---|---|---|
| `POST /api/syllabus/scan` | multipart: `subjectId` + up to 6 photo `file`s, or 1 PDF `file` (10 MB), or `text` | `{ subjectId, draft:[{title, topics[], unclear}], report:{status, read, notRead[]}, cached, disclaimer }`. AI via withAI; files never stored |
| `GET /api/chapters?subject=&exam=` | | `{ chapters:[{id, subject_id, parent_id, title, position, status, percent_read, minutesStudied, lastStudiedAt, mastery, examIds}], subjects:[{subjectId, chapters, done, reading, percentRead, minutesStudied, mastery}] }`; with `exam`: that exam's chapters weakest first + `reason` |
| `POST /api/chapters` | `{ subjectId, chapters:[{title, topics[]}], replace?, source? }` | saved list (same shape as GET) |
| `PATCH /api/topics/:id` | `{ status?, percent_read?, title?, position? }` | status ↔ % kept in sync by trigger |
| `GET/PATCH /api/setup/progress` | `{ done? \| skip? \| undo?: step, dismissed? }` | `{ steps:[{key,title,href,done,skipped}], finished, total, next, dismissed }` |

Minutes per chapter come from `focus_sessions.topic_id` / `study_logs.topic_id` (view `topic_minutes`); mastery = rules over practice tests + past-paper mistakes (`src/lib/chapters.ts`). See `docs/CONNECTED.md`.

### My Work
| Route | Notes |
|---|---|
| `POST /api/diary` `{ content, date?, uploadId? }` | AI finds the work; due dates computed from the timetable. Returns draft `tasks[]` + `exams[]`, each with a `reason`, and `report.notUnderstood[]`. |
| `GET /api/tasks?status=open&subject=&from=&to=` · `POST /api/tasks` `{ tasks[], exams[], diaryEntryId? }` | |
| `PATCH/DELETE /api/tasks/:id` | tick done, rename, move, reorder |
| `GET /api/tonight?date=` | tonight's plan with time slots + reasons (rules, no AI) |
| `GET/POST /api/exams` · `PATCH/DELETE /api/exams/:id` | countdown in `daysLeft`; `readiness` (rules, 0–100: half % read, half test mastery, with `weakest` and Why-this `steps`, `src/lib/exam-plan.ts`); `topic_ids` = chapters the exam covers |

### My Learning
| Route | Notes |
|---|---|
| `GET/POST /api/notes` · `GET/PATCH/DELETE /api/notes/:id` | |
| `POST /api/notes/:id/summarise` | AI key points + key terms (re-used until the note changes) |
| `POST /api/notes/:id/flashcards` `{ count }` | AI draft cards → save chosen ones with `POST /api/flashcards` |
| `GET /api/flashcards?subject=&due=1` · `POST /api/flashcards` `{ cards[] }` | |
| `PATCH /api/flashcards/:id` `{ review: "knew"\|"forgot" }` or `{ front, back }` | FSRS-4.5 spaced repetition: updates stability/difficulty, schedules the next review at 90% predicted recall (`src/lib/fsrs.ts`); `box` kept as a 1–5 display bucket |
| `POST /api/quiz` `{ subjectId?, topics[], noteId?, mode: normal\|hard, count }` | **Hard mode** = harder questions, 25 s vs 60 s per question. No answers returned. |
| `GET /api/quiz` · `GET /api/quiz/:id` | history; retake (no answers) |
| `POST /api/quiz/:id/submit` `{ answers[], timeTakenS }` | score, review with explanations, `weakTopics` |
| `POST /api/explain` `{ message, subject?, history? }` | study-buddy chat / "Explain this to me" |

### My Progress (Level 2/3)
| Route | Notes |
|---|---|
| `GET /api/progress?days=14` | chart data: daily study minutes + tasks done, quiz score trend, per-subject time, streak, totals |
| `GET /api/grades?nextWeight=1` · `POST /api/grades` · `PATCH/DELETE /api/grades/:id` | **Grade Tracker**: current weighted grade, predicted grade (trend line), score needed on the next assessment to hit `target_percent` |
| `GET/POST /api/goals` · `PATCH/DELETE /api/goals/:id` | kinds: tasks, study_minutes, quiz_score, custom; progress computed live |
| `GET/POST /api/focus` `{ taskId?, subjectId?, topicId?, minutes? }` · `POST /api/focus/:id/stop` | **Focus mode**: server-timed sessions feed Progress and goals |

## Game layer (keeps it fun; all rules, no AI)

XP and coins are written only by database triggers/functions (each thing pays once), so they can't be faked.
Quest done 20+ XP (+50% on time) · focus 2 XP/min · quiz 10/correct (15 hard) · flashcard 2 · manual study log 1/min (max 120/day).
Level L needs 50×(L−1)×L XP.

| Route | Notes |
|---|---|
| `GET /api/game` (read-only) · `POST /api/game` (same, but first spends a streak freeze for a missed day and pays new achievements) | level, coins, streak (+freezes), companion mood + line (vibe: formal/fun/brainrot), per-subject study time + mastery, `nextUp` (what to study next, with reasons), 3 daily missions, exam bosses (exams from the diary become bosses; subject XP = damage), achievements, recent XP, weekly recap |
| `POST /api/game/missions/claim` `{ key }` · `POST /api/game/bosses/claim` `{ examId }` | re-checked on the server, then signed with `CLAIM_SECRET`; `claim_reward` rejects unsigned claims |
| `GET/POST /api/game/shop` `{ item }` · `POST /api/game/equip` `{ slot, item }` | cosmetics + streak freezes only |
| `GET /api/study` · `POST /api/study/log` `{ subjectId, topicId?, minutes, note? }` | study time per subject; log time studied without the timer |
| `GET/POST /api/friends` `{ code }` · `POST /api/friends/:id` `{ accept }` · `DELETE /api/friends/:id` | add by friend code |
| `GET /api/leaderboard?days=1\|7\|30` | me + friends: points, homework done, study minutes, homework per subject. Friends see totals only. |

Companions: Kai, Mochi, Volt, Sora (original characters). Set with `PATCH /api/me` `{ companion, companion_name, vibe }`.

## Guide rules → where they're handled

- Live AI replies include `disclaimer` ("AI can make mistakes…"): show it.
- AI content is a draft the student checks (scans, diary tasks, flashcards); output is validated, never saved unchecked.
- No real names: nickname only. Photos are deleted after reading. The guide also says not to collect real passwords:
  for the demo, use sample accounts and tell testers not to reuse a real password.
- Study-buddy: simple, safe well-being tips only; no medical advice.

### Added Dec 2026 (connected workflow)
| Route | Body | Returns |
|---|---|---|
| `POST /api/transcribe` | multipart `audio` (≤8 MB), `lang?` | `{ text }`. OpenAI Whisper on Groq, Gemini fallback; withAI allowance + cache; audio not stored. Browser falls back to its own Web Speech API if this fails |
| `GET /api/quiz/wrong` | | `{ wrong:[{question, options, chosen, answer, explanation, topic, subject}], total }`, questions missed and not since answered right. Uses `my_submitted_quizzes()` (security definer, submitted tests only) |
| `GET /api/tonight?light=1` | | "I'm overwhelmed": the 2 most urgent items, ≤25 min each, plus `waiting` count |
| `POST /api/diary` | `uploadIds[]` (≤6 per call) | several diary pages or class-chat screenshots in one AI call |

Changes: `/api/tonight` revision items name the exam's weakest chapter (`topicId`, via `chaptersToRevise`). Next-up (`src/lib/game/state.ts`) picks a real chapter id. Quiz submit files missed topics UNDER the tested chapter (never as new chapters).
