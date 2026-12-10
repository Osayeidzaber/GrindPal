# GrindPal redesign: phone-first (Dec 2026)

Why: on a phone the app felt like a website squeezed down: solid pink/lilac/mint blocks, cards inside cards,
the plan below the fold, 13-screen pages. Goal: feels like a real app, one thumb, one obvious next step per screen.

## Rules taken from the 7 videos
**Design terms / niche hacks (charles, theecommguy):** tabular numbers · optical centring · no layout shift (skeletons
the same size as content) · optimistic updates · touch targets ≥ 44px · comfortable leading and line length ·
origin-aware popovers (menus grow out of the button that opened them) · OKLCH colours · safe-area padding ·
stagger only on first load · affordance (buttons look pressable) · interruptible animations · progressive disclosure
(show more only when needed) · shared-element transitions · concentric radius (inner = outer − padding) · alpha
borders · layered shadows · balanced headlines · strong ease-out · tactile buttons (scale .97 on press).

**Unslop AI designs (charles):** delete filler badges and eyebrows · drop redundant labels · use one design system ·
show the real product · enlarge the main feature · group with spacing, not boxes · specific headings · one
emphasised CTA · one accent colour · consistent icons · no decorative embellishments · improve text contrast ·
add loading states · animate useful feedback.

**AI slop indicators (murphmaxxing):** avoid arrows on every button, dots between words, eyebrows, cream
backgrounds, one italic word, sparkle icons, *everything in a card*, numbered sections, pulsing dots, glows,
coloured left borders, three icon cards in a row, pills above headlines, made-up stats, fade-up on every section.

**13 microinteractions (shiv):** button press · sliding tab indicator · number counter · expanding cards ·
icon morph · slide direction (back goes back) · animated sorting · interruptible animations · animated undo.

**App navigation that isn't slop (arshan):** tab bar that shrinks on scroll · floating pill · tab that grows into a
menu · animated tab icons · large title that collapses into the top bar.

**Security (pen-test video):** checked separately; see "Security notes" below.

## The plan
1. **System, not pages.** Restyle the shared `.gp-*` classes so every screen changes at once:
   neutral near-black (less purple), one surface level, alpha borders, layered shadows, radius 20/12,
   mint is the only colour that means "do this". Subject colours only as small dots.
   Solid pink/lilac/orange stat blocks go; numbers sit in quiet cards.
2. **Lists, not card piles.** Grouped lists with dividers (`.gp-list`) for tasks, subjects, nudges.
3. **Phone shell.** Floating pill tab bar (Today, Diary, Study, Focus, More) that shrinks while scrolling down,
   icon bounce on tap, "More" grows out of its tab. Big page title collapses into the top bar on scroll.
4. **Today, rebuilt around one question: "what do I do now?"**
   date + greeting → Tonight card (count, minutes, *Start tonight*) → heads-up rows → tonight's list →
   tomorrow's classes (from the timetable, so you know what's due) → exam countdown → week stats.
5. **Planner on phones** = one day at a time with a day switcher (the school routine has 7 periods × 5 days;
   a sideways-scrolling grid is unreadable on a phone).
6. Desktop keeps the top pill nav and a centred column; nothing is phone-only except the shell.

## Security notes (from the pen-test video, checked against our code)
Not checked yet. The ones that apply to this stack: spoofed `X-Forwarded-For` in rate limits, OAuth email
trust (Discord), regex inputs (ReDoS), and token randomness.

## Built so far
- System: neutral tokens, alpha borders, layered shadows, radius 20/12, solid colour tiles neutralised app-wide (`.gp .gp-solid`), `.gp-list` grouped lists, `.gp-sec` section heads, `.gp-chips`, `.gp-hero`, `.gp-stats`, `.gp-toast`.
- Shell (phone): floating pill tab bar with sliding highlight, shrinks to icons while scrolling down, icon pop on tap, More grows from its tab; title collapses into the solid top bar (`html[data-scrolled]`, `html[data-down]` set in `shell.tsx`).
- Today: date + greeting, Tonight hero with one CTA, heads-up list, tonight's list with undo toast, next school day's classes (skips weekend), exam row, week stats, study-next, time per subject (5, expandable).
- Planner: one day at a time, Sunday-first day switcher with sliding pill and busy dots, periods numbered like the school routine.
- Focus (ring timer, no gradient), Diary (one column), Study, Progress (add-mark folds away, unmarked subjects as chips), Goals, Friends: rebuilt as lists. Tonight, Exam, Subjects: toned down.
