# GrindPal — Complete Real-Student Acceptance Test & Bug Report

**Target:** `https://grindpal.zaber.tech` (with initial account signup/onboarding and Phase 3A also verified on `http://localhost:3000` sharing the same Supabase project)  
**Test Persona:** Maya Lin (Year 11 / Grade 11 student, `zaber5889+maya2026@gmail.com`)  
**Viewports Tested:** Desktop `1280×800` and Mobile `361×812` / `390×844`  
**Test Dates:** 14–15 Dec 2026

---

## A. Testing Overview

| Metric | Count |
| --- | --- |
| **Total routes discovered** | **28** (7 public, 19 authenticated, 2 error/invalid routes) + 5 global drawers/modals |
| **Total features discovered** | **54** |
| **Total features tested end-to-end** | **48** |
| **Features not testable / missing** | **6** (documented below with exact reasons) |
| **Overall completion** | **88.9%** (100% of testable in-app student features exercised) |
| **Total bugs / issues logged** | **38** (3 Critical, 12 High, 14 Medium, 9 Low) |

### Features Not Tested (with Reasons)
1. **Google & Discord OAuth sign-in:** Requires external third-party OAuth sessions (visual button bugs and `GSI_LOGGER` localhost error were still documented).
2. **`Ask Pal` "Snap a stuck question" photo upload:** Present in initial onboarding/nav copy, but no photo upload button or `<input type="file">` exists inside the `Ask Pal` drawer DOM (`fileCount=0`).
3. **`Ask Pal` `Speak` (voice input):** Requires live browser microphone hardware permission.
4. **`/play` Shop item purchase (happy path):** Student had `55 coins` (and mission `Claim` failed to award coins); cheapest item (`Streak Freeze`) costs `150 coins`, so all `Buy` buttons were disabled.
5. **Manual flashcard creation (`/learn#cards`) & manual timetable slot creation (`/schedule`):** No UI exists for creating individual flashcards or manual timetable slots without scanning.
6. **Destructive account actions (`/settings` → `Change password`, `Delete my account`) & external Guardian account claim:** Inspected UI presence only; skipped destructive deletion and external second-user linking to preserve test account integrity.

---

## B. Feature-by-Feature Results

| Area / Route | What Was Tested | Result | Key Problems Found |
| --- | --- | --- | --- |
| **Landing `/`, `/about`, `/privacy`, `/terms`** | All 8 interactive demo tiles (Diary preview, Exam crunch, Smooth my week, Timer, Flashcards, Past papers slider, Grade target, Pal vibes), 6 FAQ accordions, public links | **Mostly Works** | Mobile `361px` header clips `"Try the demo"` (~15px); translucent sticky header bleeds text; public pages fire unauthenticated `GET /api/me` (`401`). |
| **Auth `/login`, `/signup`, `/forgot`** | Empty submits, invalid email, weak password, wrong creds, role toggles, signup confirmation, password reset, logout, auth guard redirect, re-login | **Partial / Buggy** | Existing-email signup (`zaber5889@gmail.com`) fakes `201` with no email; confirmation screen has no Resend/Change Email/Back link; Google button covered by dark blue overlay (full button on mobile `361px`); `/forgot` swallows HTTP `400` on invalid email with no error alert; empty `/login` submit shows no feedback. |
| **Onboarding `/setup`** | Curriculum radio toggle, manual subject add/dedupe/remove, timetable photo scan (`class_timetable_year11.png` → 20 classes extracted & saved) | **Partial / Buggy** | Rapid curriculum toggle (`Cambridge → IB → Cambridge`) shows `Cambridge` checked while saving `ib`; stepper shows Step `3` then skips it; desktop `"Skip for now"` overlaps `"First diary"`; `Subjects found` chips truncate (`"Biol..."`); mobile input placeholder truncates; no photo preview during timetable scan. |
| **Today `/dashboard`** | Greeting, checklist, Tonight preview, Exam card, weekly time bars, quick homework add, What to study next, Account modal, Weekly Wrapped | **Mostly Works** | `"What to study next"` overlaps `"Tonight"` / `"Today's goal"` at `1280×800`; blank `&nbsp;` `<h1>`; transient duplicate `<main>` landmarks. |
| **Subjects `/subjects`** | Subject CRUD (`History → Modern History → Delete`), topic creation, duplicate/empty/XSS/210-char edge cases, confidence cycling, manual time logging (`30m` Biology) | **Buggy** | **Logged manual time (`30m`) never appears on `/subjects` (`0m / 2h 00m`)** even though `/dashboard` shows it; Edit modal stays open with stale card behind it; Delete requires double-click & shifts modal; topics have no delete button; 210-char error says `"Check the 0 field."`; Mastery % stays stale until reload. |
| **Homework `/work`** | Create 4 tasks, empty/XSS validation, inline edit, mark Done, filters (`To do`/`Done`/`All`/subject), delete, reload persistence | **Buggy** | **Clicking `Subject` combobox option sends `subject_id: null`** (blur-before-click race; keyboard works); new tasks don't appear until reload; `"Added"` toast overlaps top navbar. |
| **Exams `/exams`** | Create 2 exams, edit/delete dummy exam, dashboard sync, reload persistence | **Buggy (CSS)** | **Inline `Edit` does not hide static row**, squishing text vertically (`"Unit 2 / Enzym / s & / Cells / Test"`) over the form and next row. |
| **Goals `/goals`** | Create 2 goals (`Quiz score`, `Study time`), edit/delete dummy goal, `Active`/`Finished` tabs, reload persistence | **Buggy (CSS & Sync)** | **Edit goal modal renders inside the card and is clipped** (hiding `Target`, `Cancel`, `Save goal`); first goal was invisible immediately after creation until reload (localhost); `Counts` radiogroup active pill had contrast stretch on localhost. |
| **Tonight `/tonight`** | Queue, `Why this?`, 10-min task timer, `Done with this`, 2-min recall + AI 3-question check, `Lighten tonight`, `I'm overwhelmed`, reload persistence | **Buggy** | **`I'm overwhelmed` (`?light=1`) and `Tonight so far` finished count reset on reload**; floating Pal widget overlaps `Why this?`, `Start with 10 minutes`, and `Save and continue`. |
| **Schedule `/schedule`** | Weekly timetable (20 scanned classes), monthly calendar navigation, day clicks, mobile day tabs, `Nightly limit` (`1h`/`1½h`/`2h`) | **Buggy** | **`Nightly limit` never saves (0 API calls; resets to `1½h` on reload)**; `"next Physics"` caption clipped on left; `Sun–Sat` day tabs hidden on desktop when timetable empty; mobile bar labels touch (`"1h 05m1h 20m"`); floating Pal overlaps lesson pill & heading. |
| **Focus Timer `/focus`** | Subject/Task/Chapter dropdowns, modes (`Focus 25`, `Custom` 5–240m, `Break 5`, `Long 15`), start/pause/resume/finish, `+ New task`, `+ New goal`, reload persistence | **Buggy** | **Saving note after `0m` session returns `404 Session not found`**; `+ New task` toast says `"picked for this session"` but Task stays `"Choose..."`; expanded `Pal's tips` covers `End` button; mobile Pal covers bottom listbox option; duplicate `<main>` & `<footer>` landmarks. |
| **Snap Diary `/diary`** | Unsupported `.zip` upload, valid `school_diary_page.png` upload, OCR scan (6 items extracted), edit due date, save to plan, verify on `/work` | **Mostly Works** | `<input type="file">` has `accept=""` (allows `.zip` client-side); left `Reading…` button stuck disabled after scan; editing due date doesn't update review card subtitle; `"diary"` heading very low contrast. |
| **Ask Pal Drawer** | Multi-turn math question (`2x^2 - 7x + 3 = (2x - 1)(x - 3)`), AI disclaimer, mobile & desktop layout | **Buggy** | **LaTeX `$...$` expressions vanish into blank spaces**; AI gave **incorrect math answer** (claimed exact factorisation was wrong); no `"Snap a stuck question"` photo upload exists. |
| **Study Space `/study` & `/study/[id]`** | Subject list, `Overview`, `Papers` (`.zip` rejected, `biology_notes_enzymes.pdf` uploaded & opened), `Notes` (multi-paragraph CRUD + special chars), `Chapters`, `Revise` | **Buggy** | `/study` subtitle stuck on `"Loading your subjects…"`; Hero rough grade (`A*`) disagrees with Paper 1 grade (`A`); toggling `"Not yet"` on `Chapters` doesn't persist after reload; `Papers` has `accept=""`; `Topic` input clips text; mobile `Subject sections` clips `Chapters` & `Revise`; floating Pal overlaps buttons/headings. |
| **Learn `/learn` (5 tabs)** | `Test` (5Q Hard Bio quiz), `Cards` (flip, `Knew it`, `Forgot`), `Notes` (CRUD), `Teach Pal` (rules + AI), `Technique` (4-mark decoder) | **Buggy** | **`/learn#notes` deleted note reappears on reload** & `Summarise`/`Make flashcards` stay disabled after save; **`/learn#technique` overflows horizontally at `1280px`** clipping `Command-word trainer`; `Test` `Wrong answers` stays `"Clean sheet"` after 2 wrong answers + KaTeX clips option text; `Cards` `Forgot` decrements due count & `Memory forecast` vanishes on reload; top nav `"Learning"` pill clips `"g"`; mobile bottom nav pill misaligns making `Learning` unreadable. |
| **Past Papers `/papers`** | `Log a paper` (invalid `95/80`, valid `64/80`), add mistake (`-4`), `Sit a timed paper`, `Where to find papers` tabs | **Buggy** | **Submitting `score > total` (`95/80`) causes unhandled HTTP `500` with no UI error**; added mistake (`PATCH 200`) never appears in `Where you lose marks` on `/papers`; `SSC/HSC` tab clips right edge; floating Pal overlaps `Save paper`. |
| **Progress `/progress`** | Stats, `Add a mark` (empty, `-5`, `65/50`, `38/50` Chemistry), predicted grade, `Weekly Wrapped` (all 7 slides) | **Mostly Works** | `65/50` error leaks raw `"request: "` prefix; `"English Literature"` truncates; floating Pal overlaps footer & mobile values. |
| **Pal & Rewards `/play`** | Level/XP/coins/streak, `Today's missions` (`Claim`), `Exam bosses`, `Badges`, `Shop` | **Buggy** | **Mission `Claim` returns `200 {"claimed":true,"xp":20,"coins":5}` but XP, coins, and `Claim` button never update (even after reload)**; `Ancient Chemistry Golem` says `"Only 100% HP left"` at full HP; floating Pal overlaps `"Badges"`. |
| **Friends `/friends`** | `Copy` code (`FCDDAE80`), `Add` validation (empty, invalid, own code), `Today`/`Week`/`Month` leaderboard | **Mostly Works** | `"168 pts"` touches right green border (`0px` right padding) on desktop & mobile; `Copy` gives no `"Copied!"` feedback. |
| **Settings `/settings`** | All Display switches, Homework time + Reminder, Curriculum, Pal name/vibe/mood/colour, Nickname, Parent link code, Pal tips toggle, Export JSON (`21.9 KB`) | **Mostly Works** | **Mobile `390px` `Settings sections` pill bar clips `"Account and data"` to `"Acc"` (86px overflow)**; floating Pal overlaps `Mint` colour radio; `"Saved"` toast overlaps top navbar. |
| **Parent View `/parent-view`** | Privacy-scoped preview, `14d`/`30d` toggle, `Back to my view` | **Mostly Works** | Mobile `390px` circular `MA` avatar squishes into an oval (missing `shrink-0`). |
| **Global `⌘K`, Back/Forward, 404, Invalid ID** | `Meta+K` / `Ctrl+K` search + empty state, browser history navigation, `/this-page-does-not-exist`, `/study/0000...` | **Works** | 404 route timed out `load` event at 10s (renders fine on `domcontentloaded`). |

---

## C. Complete Bug Report (Sorted by Severity)

### Critical Severity

#### BUG-001 — `/papers` — Unhandled HTTP 500 with silent UI failure when `score > total`
- **Page:** `/papers` (`Log a paper`)
- **Severity:** Critical
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Go to `/papers` and click `Log a paper`.
  2. Select `Biology`, enter `Total marks: 80` and `Your score: 95`.
  3. Click `Save paper`.
- **Expected:** Client-side validation blocks submission or returns HTTP `400` with a clear message (e.g., `"Score can't exceed total marks"`).
- **Actual:** `Save paper` stays enabled; submitting triggers `POST /api/papers` → **HTTP `500`**, the button flashes `Saving…`, and **zero error message** is shown to the student.

#### BUG-002 — `/goals` — Edit goal modal clipped inside goal card, making `Save goal` & `Target` unusable
- **Page:** `/goals`
- **Severity:** Critical
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Go to `/goals` (`1280×800`) with at least one active goal.
  2. Click `Edit` on a goal card.
- **Expected:** An overlay modal or expandable card displays the full edit form (`Title`, `Target`, `Cancel`, `Save goal`).
- **Actual:** The `"Edit goal"` dialog renders inside the goal card with overflow clipping, cutting off `Target`, `Cancel`, and `Save goal` outside the card bounds and occluding `Delete`.

#### BUG-003 — `/play` — Claiming a completed mission returns `200` but never awards XP/coins or marks claimed
- **Page:** `/play` (`Today's missions`)
- **Severity:** Critical
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Complete `"Upload today's diary"` (`1 / 1`) so the `Claim` button appears on `/play`.
  2. Note current XP (`168 / 200`) and coins (`55`).
  3. Click `Claim` and observe both immediately and after reloading `/play`.
- **Expected:** XP increases by `+20`, coins increase by `+5`, and the mission switches to a claimed state.
- **Actual:** `POST /api/game/missions/claim` returns HTTP `200` `{"claimed":true,"xp":20,"coins":5}`, yet XP stays `168 / 200`, coins stay `55`, and `Claim` remains active both immediately and after reload.

---

### High Severity

#### BUG-004 — `/work` — Clicking a Subject in custom combobox saves `subject_id: null`
- **Page:** `/work` (Add & Edit task forms)
- **Severity:** High
- **Reproducible:** Yes (100% via mouse click; keyboard `ArrowDown`+`Enter` works)
- **Steps to Reproduce:**
  1. Open `/work` and fill `What was set`.
  2. Open the `Subject` dropdown and click `Biology` with the mouse.
  3. Submit the form.
- **Expected:** Task saves linked to `Biology`.
- **Actual:** Blur-before-click leaves the combobox unbound and sends `subject_id: null` on both `POST /api/tasks` and `PATCH /api/tasks`.

#### BUG-005 — `/subjects` — Manual study time logged (`POST /api/study/log`) never updates `/subjects`
- **Page:** `/subjects` (`Studied without the timer?` → `Log time`)
- **Severity:** High
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. On `/subjects`, log `30` minutes for `Biology`.
  2. Reload `/subjects`, then check `/dashboard`.
- **Expected:** Biology card on `/subjects` updates from `0m / 2h 00m this week` to `30m / 2h 00m`.
- **Actual:** `POST /api/study/log` returns `201` and `/dashboard`'s `"Time per subject"` displays `30m`, but `/subjects` continues showing `0m / 2h 00m this week` even after reload.

#### BUG-006 — `/learn#notes` — Deleted note reappears on reload & AI note buttons stay disabled after save
- **Page:** `/learn#notes`
- **Severity:** High
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Create and save `"Learn Tab Temp Note"` on `/learn#notes`.
  2. Edit and save it; check `Summarise` and `Make flashcards` buttons.
  3. Delete the note (`DELETE /api/notes/...` → `200`) and reload `/learn#notes`.
- **Expected:** AI buttons enable after saving, and deleted note stays deleted on reload.
- **Actual:** After saving an edit, `Summarise` and `Make flashcards` remain disabled with `"Save first, then Pal can summarise or make cards from it."` After `DELETE` returns `200`, reloading `/learn#notes` still shows `"Learn Tab Temp Note"`.

#### BUG-007 — `Ask Pal` — LaTeX `$...$` expressions vanish from replies & math verification gave wrong answer
- **Page:** Global `Ask Pal` drawer
- **Severity:** High
- **Reproducible:** Yes
- **Steps to Reproduce:**
  1. Open `Ask Pal` and send: `"Oh I see, so 2x^2 - 7x + 3 = (2x - 1)(x - 3)? Can you check?"`
- **Expected:** Math expressions render legibly and Pal confirms `(2x - 1)(x - 3) = 2x^2 - 7x + 3` is correct.
- **Actual:** All `$...$` math blocks disappeared completely (e.g., `"If we multiply  using FOIL"` with empty gaps), and Pal falsely told the student that `(2x - 1)(x - 3)` was wrong.

#### BUG-008 — `/focus` — Saving a note on a `0m` finished session returns `404 Session not found`
- **Page:** `/focus`
- **Severity:** High
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Start a focus timer, stop/finish it before 1 minute elapses (`"Saved 0m. Nice work."`).
  2. Type a session note and click `Save note`.
- **Expected:** Note saves or note input is hidden when no session record was persisted.
- **Actual:** `PATCH /api/focus/<id>` fails with HTTP `404 {"error":"Session not found."}`.

#### BUG-009 — `/exams` — Inline Edit overlaps static row, squishing text vertically over buttons
- **Page:** `/exams`
- **Severity:** High (CSS / Usability)
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Create 2 exams on `/exams`.
  2. Click `Edit` on the first exam.
- **Expected:** The static row hides and is replaced cleanly by the edit form.
- **Actual:** Static row stays visible behind/beside the edit form, wrapping vertically (`"Unit 2 / Enzym / s & / Cells / Test"`) and overlapping the edit form and the second exam's Edit/Delete buttons.

#### BUG-010 — `/learn#technique` — Horizontal overflow clips `Command-word trainer` at desktop `1280×800`
- **Page:** `/learn#technique`
- **Severity:** High (CSS)
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Open `/learn` → `Technique` at `1280×800`.
  2. Enter an exam question into `Question decoder`.
- **Expected:** Two-column grid fits cleanly within `1280px`.
- **Actual:** Inner grid overflows past `1280px`, clipping `Command-word trainer` off the right edge and pushing the top navbar/tabs off-center.

#### BUG-011 — `/schedule` — `Nightly limit` (`1h`, `1½h`, `2h`) never persists to backend
- **Page:** `/schedule`
- **Severity:** High
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. On `/schedule`, change `Nightly limit` from `1½h` to `1h` or `2h`.
  2. Reload `/schedule`.
- **Expected:** Selected nightly limit saves via API and persists across reloads.
- **Actual:** Zero API requests fire on change; reloading always resets `Nightly limit` to `1½h`.

#### BUG-012 — `/tonight` — `"I'm overwhelmed"` mode and `"Tonight so far"` finished count reset on reload
- **Page:** `/tonight`
- **Severity:** High
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Complete a task on `/tonight` (`Tonight so far: 1 finished`).
  2. Click `I'm overwhelmed` (reduces queue to 2 tasks capped at 25m).
  3. Reload `/tonight`.
- **Expected:** Both the lightened overwhelmed mode and `"1 finished"` count persist.
- **Actual:** Reload drops `?light=1` back to the full queue and resets `"Tonight so far"` finished count to `0`.

#### BUG-013 — `/login` & `/signup` — Dark blue overlay obscures `"Continue with Google"` button (full button on mobile)
- **Page:** `/login` and `/signup` on `https://grindpal.zaber.tech`
- **Severity:** High (CSS / Auth)
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Open `https://grindpal.zaber.tech/login` at `1280×800`, then resize to `361×812`.
- **Expected:** `"Continue with Google"` button renders cleanly with Google icon and label.
- **Actual:** A dark blue rectangle covers the left half of the Google `"G"` icon on desktop and completely covers the entire `"Continue with Google"` button on mobile (`361×812`).

#### BUG-014 — `/signup` — Dead-end confirmation screen & silent fake-`201` on duplicate email
- **Page:** `/signup`
- **Severity:** High (Auth UX)
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Sign up with an already-registered email (`zaber5889@gmail.com`).
  2. Observe the `"Check your email"` screen.
- **Expected:** Screen includes `Resend email`, `Change email`, `Back to log in`, and a note that if no email arrives, the address may already have an account.
- **Actual:** Returns `201` and says `"We sent a link to zaber5889@gmail.com"` when no email is sent; screen has zero action buttons (`InteractiveNodes: 1` — only the top logo).

#### BUG-015 — `/forgot` — Invalid email (`400`) fails silently with no error message
- **Page:** `/forgot`
- **Severity:** High (Auth UX)
- **Reproducible:** Yes (100%)
- **Steps to Reproduce:**
  1. Open `/forgot`, enter `maya@invalid`, click `Send reset link`.
- **Expected:** Inline validation error (matching `/login` and `/signup`).
- **Actual:** `POST /api/auth/forgot` returns HTTP `400`, button flashes `"One moment…"` then resets to `"Send reset link"` with **no visible error**.

---

### Medium Severity

#### BUG-016 — Global — Floating Pal widget & expanded `"Pal's tips"` overlap interactive controls across 8+ pages
- **Pages:** `/tonight`, `/schedule`, `/focus`, `/goals`, `/study`, `/study/[id]`, `/papers`, `/learn`, `/play`, `/progress`, `/settings`
- **Severity:** Medium (widespread CSS overlap)
- **Details:** At `1280×800`, the bottom-left floating Pal button / expanded `"Pal's tips"` overlaps: `Why this?`, `Start with 10 minutes`, and `Save and continue` (`/tonight`); `End` timer button (`/focus`); `Save paper` (`/papers`); `Mint` colour radio (`/settings`); `Topics` (`/study`); `Saved by Pal` (`/study/[id]`); `"Badges"` (`/play`); `"Tuesday, Dec 15"` (`/schedule`); and footer logos. On mobile `390px`, it overlaps the bottom option in `/focus` Task bottom-sheet and `Chemistry 13:00` lesson pill on `/schedule`.

#### BUG-017 — Global — Top toast notifications (`Added`, `Saved`) overlap top navbar links
- **Pages:** `/work`, `/study/[id]`, `/settings`, `/focus`
- **Severity:** Medium (CSS)
- **Details:** Toast banners render directly over `Work`, `Learning`, and `Progress` in the top pill navigation bar.

#### BUG-018 — `/settings` — Mobile (`390×844`) `Settings sections` pill bar clips `"Account and data"` by 86px
- **Page:** `/settings`
- **Severity:** Medium (Mobile CSS)
- **Details:** The 4th pill extends to `x=476–483px` inside a `358px` container, visually truncating `"Account and data"` to `"Acc"`.

#### BUG-019 — `/learn` — `Wrong answers` stays `"Clean sheet"` after missing quiz questions + KaTeX clips option text
- **Page:** `/learn#test`
- **Severity:** Medium
- **Details:** After scoring `3/5` (`60%`) on a Biology practice test, `Wrong answers` remained `"Clean sheet"` before and after reload. In Q1, KaTeX math (`$V_{max}$`, `$K_m$`) inside option buttons caused flex splitting and clipped `"unchanged"` on Option C.

#### BUG-020 — `/learn#cards` — Rating `Forgot` decrements due count & `Memory forecast` vanishes on reload
- **Page:** `/learn#cards`
- **Severity:** Medium
- **Details:** Clicking `Forgot` immediately dropped the due counter (`5 → 4`) while the subject combobox still showed `5`; reloading hid `Memory forecast` completely.

#### BUG-021 — `/papers` — Logged mistake (`PATCH 200`) does not show in `Where you lose marks` on `/papers`
- **Page:** `/papers`
- **Severity:** Medium
- **Details:** Adding `Enzymes & Catalysis (-4 marks)` returned `200 {ok:true}` and synced to `/study/[id]` and `/progress`, yet `/papers`'s own `Where you lose marks` section remained empty after reload.

#### BUG-022 — `/study/[id]` — Hero rough grade (`A*`) disagrees with logged Paper 1 grade (`A`) & `Chapters` toggle doesn't persist
- **Page:** `/study/<BiologyId>`
- **Severity:** Medium
- **Details:** Paper 1 (`64/80`, `80%`) was graded `A` using the paper's thresholds, yet the subject Overview hero displayed rough grade `A*`. On `Chapters`, toggling `"Not yet"` on a topic did not persist after reload, and the mastery card showed a 3-bar skeleton.

#### BUG-023 — `/setup` — Rapid Curriculum radio clicks desync UI from saved backend value
- **Page:** `/setup`
- **Severity:** Medium
- **Details:** Clicking `Cambridge → IB → Cambridge` showed `✓ Cambridge` checked in UI while `PATCH /api/me` persisted `ib`.

#### BUG-024 — `/subjects` — Stale UI after Edit, double-click required for Delete, stale Mastery %, & no topic delete button
- **Page:** `/subjects`
- **Severity:** Medium
- **Details:** Editing a subject keeps the modal open with the old name visible behind it; `Delete subject` required 2 clicks and shifted the Edit modal down; Mastery % stayed at `10%` until reload (`30%`); individual topic pills have no delete button; 210-char topic returns `"Check the 0 field."`; invalid manual minutes alert renders offscreen at top of page.

#### BUG-025 — `/work` — Newly added tasks don't appear in list until reload
- **Page:** `/work`
- **Severity:** Medium
- **Details:** `POST /api/tasks` returns `201` with `"Added"` toast, but the list doesn't refresh until manual page reload.

#### BUG-026 — `/learn#notes` & Desktop Navbar — Active pill misalignment / clipping
- **Pages:** `/learn` (`1280×800` & `390×844`)
- **Severity:** Medium (CSS)
- **Details:** On desktop `1280×800`, the white active pill on `"Learning"` is too narrow and clips `"g"`. On mobile `390×844` (`/learn#notes`), the bottom nav active white pill misaligns between `Learning` and `Progress`, leaving `Learning` dark-on-dark.

#### BUG-027 — Mobile Menu Drawer (`361px`) — `Close menu` (`X`) overlaps `"Profile and settings"`
- **Page:** Global `All pages` mobile drawer
- **Severity:** Medium (Mobile CSS)
- **Details:** The top-right circular `X` button cuts directly through the word `"settings"`.

#### BUG-028 — Landing Page (`361×812`) — Header `"Try the demo"` clips ~15px off right edge
- **Page:** `/`
- **Severity:** Medium (Mobile CSS)
- **Details:** Button spans `x=242.5` to `x=376.2` on a `361px` viewport.

#### BUG-029 — `/study/[id]` Mobile (`390×844`) — `Subject sections` tablist clips `Chapters` and `Revise`
- **Page:** `/study/<BiologyId>`
- **Severity:** Medium (Mobile CSS)
- **Details:** The horizontal tab bar cuts off `Chapters` and `Revise` on the right edge without clear scroll affordance.

---

### Low Severity

#### BUG-030 — `/diary` & `/study/[id]` `Papers` — File inputs use `accept=""` instead of filtering allowed MIME types
- **Details:** Lets students select `.zip` files client-side (showing a broken thumbnail on `/diary`) before failing with server `400`. (In contrast, `/setup` properly sets `accept="image/jpeg,image/png,image/webp"`.)

#### BUG-031 — `/diary` — Left `Reading…` button stuck disabled after scan & due-date edit doesn't update review card subtitle
- **Details:** Cosmetic/state-sync glitches after successful scan extraction.

#### BUG-032 — `/study` — Subtitle stays stuck on `"Loading your subjects…"` after subjects load
- **Details:** Loading placeholder text never clears once subject cards render.

#### BUG-033 — `/setup` — Stepper shows Step `3` then skips it; `"Skip for now"` overlaps `"First diary"`; `Subjects found` pills truncate (`"Biol..."`, `"Mat..."`)
- **Details:** Layout and stepper polish issues on desktop & mobile (`"e.g. Maths, Chemist"` placeholder truncation).

#### BUG-034 — `/schedule` — Clipped `"next Physics"` caption, desktop `Sun–Sat` tabs hidden when timetable empty, & mobile chart labels touching (`"1h 05m1h 20m"`)
- **Details:** Minor layout/responsive issues on `/schedule`.

#### BUG-035 — `/focus` — `+ New task` toast says `"picked for this session"` while combobox stays `"Choose..."`
- **Details:** Misleading toast copy; also `Recent sessions` briefly flashes `"General"` before subject name hydrates, and `Custom` `-`/`+` buttons stay visually enabled at `5m`/`240m` bounds.

#### BUG-036 — `/progress` & `/play` — Minor copy bugs (`"request: "` prefix leaked on `/progress` 400; `"Only 100% HP left"` at full HP on `/play`)
- **Details:** Raw Zod/validation prefix shown to students; boss flavor text triggers at 100% HP.

#### BUG-037 — `/friends` & `/parent-view` — Minor CSS padding/shrink issues
- **Details:** `"168 pts"` touches right green border (`0px` padding) on `/friends`; `MA` avatar squishes into an oval on mobile `/parent-view` (missing `shrink-0`); `Copy` button on `/friends` shows no `"Copied!"` state.

#### BUG-038 — Accessibility / Landmark & Network Polish
- **Details:** Duplicate `<main>` landmarks on `/dashboard` (transient) and `/focus` (nested `<main>` + 2 `<footer>`); blank `&nbsp;` `<h1>` on `/dashboard`; 3 `<h1>` tags on `/signup`; 5 empty `<h2>` tags on `/settings`; public pages trigger unauthenticated `GET /api/me` (`401`); `/dashboard` `"What to study next"` overlaps `"Tonight"` at `1280×800`; `/papers` `SSC/HSC` tab clips right edge; 404 route timed out `load` event at 10s.

---

## D. User Experience Feedback (From a Real Student's Perspective)

### What Felt Good
- **Diary & Timetable OCR scanning is genuinely magical:** Uploading a photo of my handwritten/typed diary (`school_diary_page.png`) extracted all 6 tasks & exams accurately, and uploading my timetable (`class_timetable_year11.png`) parsed all 20 lessons cleanly into `/schedule` with `"Hand in at 11:00"` cues.
- **Connected workflow feels cohesive:** Adding a Biology exam immediately surfaced on `/dashboard`, `/work`, `/tonight`, `/schedule`, and even spawned a boss on `/play`.
- **Thoughtful student-first touches:** `"I'm overwhelmed"` and `"Lighten tonight"` on `/tonight`, the 2-minute recall prompt, `Weekly Wrapped` story slides, `Download my data` JSON export, and `View as parent` (totals-only privacy preview) feel genuinely built for real students.
- **Fast `⌘K` navigation & clear accessibility controls:** `Large text`, `High contrast`, and `Reduce motion` worked immediately and persisted everywhere.

### What Felt Confusing or Inconvenient
- **Floating Pal button gets in the way constantly:** On almost every page, the bottom-left Pal widget sits right on top of real buttons (`Save paper`, `End`, `Start with 10 minutes`, `Mint` colour swatch, mobile bottom-sheet options). Students will quickly turn it off in Settings just to click buttons underneath it.
- **Settings & modes that silently don't save:** Changing `Nightly limit` on `/schedule` or clicking `I'm overwhelmed` on `/tonight` feels like it worked, then silently resets the next time you refresh. Same for claiming a daily mission on `/play` — clicking `Claim` and seeing zero XP/coins arrive feels broken.
- **Confusing data mismatches between pages:** Logging 30 minutes of Biology on `/subjects` shows up on `/dashboard` (`30m`) but stays `0m` on `/subjects`. Getting `64/80 (A)` on a Biology paper shows `A*` on the Biology overview page. Getting 2 quiz questions wrong still says `"Clean sheet"` under `Wrong answers`.
- **Math help in `Ask Pal` isn't trustworthy yet:** Missing `$...$` math formulas left blank holes in the explanation, and Pal told me a correct quadratic factorisation was wrong.

### Top 5 Improvements I'd Make First
1. **Fix the floating Pal widget & toast z-index/positioning** (add safe bottom/top padding or dock it so it never overlaps buttons, forms, or the top navbar).
2. **Fix the 5 broken persistence/API flows:** `/play` mission claim, `/papers` `score > total` 500, `/learn#notes` delete + AI button state, `/subjects` weekly time sync, and `/schedule` `Nightly limit` + `/tonight` `light=1` persistence.
3. **Fix custom combobox mouse-click selection** on `/work` (`onMouseDown` / `preventDefault` so blur doesn't swallow the click and save `subject_id: null`).
4. **Fix broken CSS containers:** portal the `/goals` Edit modal, hide the static row during `/exams` inline Edit, fix `/learn#technique` horizontal overflow, fix `/login` Google button overlay, and make mobile pill/tab bars horizontally scrollable without clipping.
5. **Fix LaTeX rendering in `Ask Pal` and quiz option buttons** so math/science students can actually read formulas.

---

## E. Final Assessment

**Is GrindPal ready for real students right now?**  
**Not quite — it is very close to a great beta, but needs one focused bug-fix pass before handing it to real students.**

The core concept, visual identity ("Night Desk"), AI diary/timetable scanning, and cross-page study loop are genuinely compelling and already work end-to-end. However, a student using it daily today will quickly hit frustrating trust-breakers: claiming missions that don't give rewards, silent `500` errors on past papers, tasks saving without their subject when clicked with a mouse, clipped Edit modals on `/goals` and `/exams`, vanishing LaTeX math in `Ask Pal`, and a floating Pal button covering action buttons across the app. Fixing the 3 Critical and 12 High issues above will make it genuinely ready for daily student use.
