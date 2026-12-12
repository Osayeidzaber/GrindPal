# GrindPal: Claude Design redesign prompt

> Paste everything below the line into Claude Design. If you can, attach `DESIGN.md`, `PRODUCT.md`, the Pal mood images in `public/pal/png/` (512px) and a few screenshots of the current site from `redesign-shots/`.

---

Redesign the full GrindPal website as a set of high-fidelity screens on one canvas, at desktop (1440px) and phone (375px) sizes. This is a full visual redesign. Every screen should look and feel clearly better than it does now. Keep every feature, and don't add products, stats or features that don't exist.

## Scope: every page, built on the UI we already have

Redesign **every single page**, with no exceptions and none left at "shared upgrades only". Apply **every rule in this prompt** to each one. Build on GrindPal's **existing UI**: the Night Desk tokens, the `.gp-*` and kit classes, the components in `src/components/gp/`, Pal, the nav and tab bar, and the current fonts and colours. Make the existing UI better; don't swap it for a new look or a new component library.

The full page list (tick each one off):

- **Public:** `/` (landing), `/about`, `/pal`
- **Auth:** `/signup`, `/login`, `/forgot`, `/reset-password`, `/setup`
- **App:** `/dashboard` (Today), `/tonight`, `/diary`, `/work`, `/schedule`, `/subjects`, `/study`, `/study/[id]`, `/learn`, `/papers`, `/exam/[id]`, `/focus`, `/goals`, `/progress`, `/play`, `/friends`, `/settings`
- **Family:** `/family`, `/family/[id]`
- **System:** 404 (`not-found`), `error`, `global-error`
- **Shared:** the top nav, the phone tab bar, Ask Pal, the ⌘K command palette, sheets, toasts and the onboarding tour

Each page needs its loading, empty and error states, and must work at 375px and on desktop.

## The product

GrindPal is a smart study space for secondary students aged 12–18. Parents and teachers have read-only access. The core loop is:

1. The student photographs their paper school diary.
2. AI reads the homework and tests, and shows what it read and what it couldn't.
3. The student confirms.
4. The items become dated tasks, worked out from their timetable.
5. Tonight's plan is built.
6. They work through it with a focus timer, practice tests and flashcards.

**Positioning:** Diary photo → tonight's plan.

**Success:** within a minute of opening the app after school, a student knows what to do tonight and starts.

**Tone:** formal but fun. It's a calm study app, not a game. XP, streaks and Pal encourage, but never take over the screen.

**Mascot:** Pal, a purple character with six moods: grind, focus, done, panic, sleepy and thinking. Pal is the one playful voice, and the UI around Pal stays formal.

## Design system: "The Night Desk" (keep it)

The site is a student's desk after school: dark, quiet, with one lamp on.

- **Dark only.** Don't make a light theme or a theme toggle.
- **Neutrals** (all with a slight 285° hue, never pure grey):
  - Night `oklch(0.14 0.006 285)`: the page, and the fill inside inputs
  - Desk `oklch(0.185 0.007 285)`: tiles and panels
  - Drawer `oklch(0.225 0.008 285)`: rows inside tiles and tags
  - Hairline borders: 8% white
- **Text:**
  - Chalk `oklch(0.97 0.003 285)` for primary text
  - Pencil `oklch(0.72 0.012 285)` for secondary text, which must stay readable
  - Ink `oklch(0.15 0.02 300)` on light fills
- **Mint lamp** `oklch(0.88 0.08 180)` is the **only** action colour, with Ink text on it. There's **one mint thing per screen**.
- **Stat tiles** in lavender `oklch(0.82 0.09 295)`, pink `oklch(0.72 0.17 350)` and orange `oklch(0.82 0.12 65)` are used only for headline numbers, with Ink text. They're never used for buttons or text colour.
- **Pal Pink** `#ff2d95` is used only for the "Pal" in the wordmark.
- **Stage Plum** `oklch(0.44 0.18 320)` is a radial glow used only on the landing hero and the sign-in panel.
- **Danger** `oklch(0.72 0.17 25)` is for errors and destructive actions.
- **Type:**
  - Geist for everything, with tabular numbers.
  - Nunito 900 for the "GrindPal" wordmark only.
  - Display text is 650 weight, `clamp(40–62px)`, line height 1.02, tracking −0.035em.
  - Page titles are 680 weight, 34px (30px on phones).
  - Body text is 500 weight, 15px, line height 1.45.
  - Labels are 600 weight, 13px, in Pencil.
- **Shape:**
  - Pill buttons, 46px tall
  - 20px tiles, 14px fields, 12px inner rows
- **Layout:**
  - A centred column up to 1240px wide, with a 12-column grid and 16px gaps.
  - Tiles are arranged as a bento grid.
  - Inside a tile, group things with spacing and Drawer rows, not nested cards.
- **Navigation:**
  - Desktop: logo on the left, a centred pill nav with a sliding indicator, and Ask Pal and Settings on the right.
  - Phone (≤720px): logo and Ask Pal at the top, and a floating bottom tab bar: Today, Tonight, Study, Focus, Menu.

## Visual rules to apply everywhere

1. **Spacing:** use multiples of 4 only.
2. **Concentric radii:** the inner radius is the outer radius minus the padding. For example, a 20px tile with 8px padding has 12px rows inside it.
3. **Depth:** tonal first, with each layer a step lighter (Night → Desk → Drawer). Only floating things (sheets, popovers, the tab bar, Ask Pal) get a three-layer shadow: a soft ambient shadow, a tight contact shadow and a 1px top-edge highlight. Never use one big fake shadow.
4. **60-30-10:** about 60% Night and Desk, 30% Drawer and text, and 10% mint and meaning colours.
5. **Gradients:** blend in OKLCH so the middle never turns grey. Keep the same hue across every shade of a colour, and tone brand colours down on dark surfaces.
6. **Hierarchy:**
   - One clear focal point per screen.
   - Headings: tight line height and slightly negative tracking.
   - Paragraphs: 1.45–1.6 line height, regular weight, left-aligned, never centred.
   - Small uppercase labels: a little extra tracking.
   - Use contrast levels (Chalk and Pencil) instead of making everything the same colour.
7. **Proximity:** related text sits close together and groups sit further apart. A heading has more space above it than below. Show structure with spacing, not extra borders.
8. **Text details:**
   - Labels and buttons use sentence case.
   - Mixed text sizes on one line align on the baseline.
   - Numbers in tables are right-aligned.
   - Links have an offset underline.
   - Long text is truncated with an ellipsis.
9. **Images:** photos use cover cropping. Pal cutouts get drop shadows that follow their shape. Avatar stacks have rings in the background colour.

## Interaction rules to show in the designs

- **Buttons:**
  - Every screen has one obvious main action (Hick's law), and no two buttons look equally important.
  - Labels say what happens, for example "Build tonight's plan", never "Submit".
  - Delete sits far from Save.
  - A disabled button says what's missing.
- **Forms:**
  - Labels sit above the field, or float and shrink when the field is selected. Never use placeholder-only labels.
  - Input text is at least 16px.
  - Validation shows inline as the user types: password rules tick off live.
  - Errors appear under the field in plain words.
  - Birth date is a single number field that shows the age.
  - Use toggles or segmented controls instead of small radio buttons.
  - On phones, Save is pinned to the bottom, within reach of the thumb.
- **Progressive disclosure:** advanced options stay folded away until they're needed.
- **Loading:** use skeletons shaped like the real content, never spinners.
- **Empty states:** a Pal mood, one sentence and one mint call to action.
- **Destructive actions:** Delete account uses hold-to-confirm, with a fill under the thumb.
- **Phone rows:** swipe actions are revealed as the user swipes, and every delete has an undo.
- **Progress:** steps are joined by a connector line that fills as each one is completed.
- **Completing a task:** a small mint tick burst plays and the task text is struck through.
- **Command palette (⌘K):** shows pages and actions, with keyboard shortcuts visible next to each.
- **Notes:** selecting text shows a floating toolbar with Highlight, Make flashcard and Ask Pal.
- **Motion:** quick and settling, never bouncy or game-like. Every animation needs a reduced-motion version.
- **Accessibility:** also design a high-contrast variant (pure black and white steps, 2px borders) and check that layouts still hold at 1.15× text size.

## Screens to design

For each screen, make a desktop and a phone version, plus the loading (skeleton), empty and error states wherever they apply.

1. **Landing.**
   - The hero tells the story "Diary photo → tonight's plan" on the plum stage: a paper diary turning into tonight's plan.
   - It opens with a short Pal logo intro, then the stage frame expands into the hero.
   - There is one mint button, "Start free", bigger than feels normal, and a quieter "Try the demo".
   - Section headings are written as questions a student would ask, each with a one- or two-sentence answer.
   - It ends with an FAQ and a footer.
2. **Sign up, Log in, Forgot password, Reset password.** A split layout with the plum stage panel, floating labels and live password rules.
3. **Setup.** Onboarding steps (role, curriculum, subjects, timetable) with a connector progress line.
4. **Today.** It answers "What do I do now?": the next-up task is the one mint action, with today's tasks and streak and study-time tiles. On phones it supports pull-to-refresh.
5. **Tonight.** Tonight's ordered plan with time estimates, reorderable, and a "Start focus" button.
6. **Diary scan.** Three steps: photo → check → add.
   - While the AI is reading, skeleton rows show.
   - Lines it couldn't read are flagged at the top, never hidden.
   - The student confirms or edits each item.
7. **Work and tasks.** A list grouped by due date, with subject dots and swipe actions on phones.
8. **Schedule.** The weekly timetable and planner, with class chips.
9. **Subjects** and **Subject study space.** Topics, mastery bars, notes, flashcards and papers for one subject, with breadcrumbs.
10. **Study, Learn and Papers.** Flashcards, quizzes and practice tests, with a results view. Scores in tables are right-aligned.
11. **Exams.** The exam list, plus an exam detail page with its study plan and connector progress.
12. **Focus.** A full-height timer with a ring that fills smoothly and an icon that morphs between pause and play. While it's running, everything else is hidden.
13. **Goals.**
14. **Progress.** Time studied, homework done and mastery per subject, shown in pastel stat tiles and simple charts.
15. **Play.** XP, streaks, missions and the shop, kept calm: a study app with rewards, not a game screen.
16. **Friends.** Totals only, never content. The leaderboard has right-aligned numbers and rank changes slide.
17. **Ask Pal.** A panel that rises above the tab bar on phones. Live AI answers show a disclaimer.
18. **Settings.**
    - Settings are grouped, with advanced options folded away.
    - Pal's vibe can be set to formal, fun or brainrot.
    - Accessibility settings cover reduce motion, high contrast and large text.
    - Delete account uses hold-to-confirm.
19. **Family (parent and teacher).** A read-only view of a linked student's totals, plus linking with a one-time code.
20. **404 and Error.** Sleepy or panicking Pal, a calm message, and a way back to Today.
21. **Component sheet.** Buttons, fields, tiles, rows, tags, segmented control, bottom sheet, toast, skeleton, empty state, hold-to-confirm, command palette and the tab bar, each shown in its states (default, hover, pressed, focus, disabled, loading, error).

## Don'ts (hard)

- No light theme. No CRM-style dashboard. No game-looking UI. No merged top bar.
- No eyebrow pills above headlines. No italic accent word in a headline. No arrows on every button.
- No sparkles, glow blobs or gradient text. No emoji as decoration. No purple "AI slop" gradients.
- No coloured left-border cards (class chips in the planner are the one exception).
- No three identical icon cards. No sections numbered "01".
- No sections that fade in on scroll. Don't put everything in a card.
- No invented stats, testimonials, logos, pricing or press.
- No new fonts. Pastel tile colours are never used for buttons, links or text.

## Deliverable

One canvas, organised by flow in this order: Marketing → Auth and Setup → Core loop (Today, Tonight, Diary, Work, Focus) → Study → Progress and Social → Settings and Family → System (404, error, components).

Label every frame with its route and breakpoint. Add short annotations wherever motion or interaction matters, such as the hero intro, skeleton-to-content, swipe, hold-to-confirm and the progress connector.
