---
name: GrindPal
description: Your school diary in. Tonight's plan out.
colors:
  night: "oklch(0.14 0.006 285)"
  desk: "oklch(0.185 0.007 285)"
  drawer: "oklch(0.225 0.008 285)"
  hairline: "oklch(1 0 0 / 0.08)"
  chalk: "oklch(0.97 0.003 285)"
  pencil: "oklch(0.72 0.012 285)"
  lamp-mint: "oklch(0.88 0.08 180)"
  ink: "oklch(0.15 0.02 300)"
  lavender-tile: "oklch(0.82 0.09 295)"
  pink-tile: "oklch(0.72 0.17 350)"
  orange-tile: "oklch(0.82 0.12 65)"
  danger: "oklch(0.72 0.17 25)"
  pal-pink: "#ff2d95"
  stage-plum: "oklch(0.44 0.18 320)"
typography:
  display:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "clamp(40px, 4.8vw, 62px)"
    fontWeight: 650
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 680
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 650
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.45
    fontFeature: "tnum"
  label:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
  wordmark:
    fontFamily: "Nunito, Geist, sans-serif"
    fontSize: "22px"
    fontWeight: 900
    letterSpacing: "-0.02em"
rounded:
  pill: "999px"
  tile: "20px"
  field: "14px"
  inner: "12px"
spacing:
  scale: "4px steps: 4, 8, 12, 16, 20, 24, 32, 40, 48 (--s1…--s12)"
  tile-pad: "20px"
  grid-gap: "16px"
  section-gap: "28px"
  page-x: "24px"
components:
  button-primary:
    backgroundColor: "{colors.lamp-mint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "46px"
  button-primary-hover:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.chalk}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "46px"
  input:
    backgroundColor: "{colors.night}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.field}"
    padding: "0 16px"
    height: "46px"
    fontSize: "16px (never smaller: iOS zoom)"
  tile:
    backgroundColor: "{colors.desk}"
    rounded: "{rounded.tile}"
    padding: "{spacing.tile-pad}"
  row:
    backgroundColor: "{colors.drawer}"
    rounded: "{rounded.inner}"
    padding: "8px 12px"
  tag:
    backgroundColor: "{colors.drawer}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.pill}"
    padding: "4px 8px"
  stat-tile-solid:
    backgroundColor: "{colors.lavender-tile}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tile}"
---

# Design System: GrindPal

## Overview

**Creative North Star: "The Night Desk"**

GrindPal is the desk a student sits at after school: dark, quiet, everything in its own compartment, with one lamp on. The lamp is mint. Wherever mint appears, that is the thing to do next; everywhere else is near-black, neutral and calm. Colour is spent on meaning (the next action, a subject's dot, a warning), never on decoration.

Density is a bento of rounded dark tiles on a near-black page, grouped by spacing rather than by more boxes. Numbers are big, tight and tabular, because study time, streaks and counts are the content. Pal, the purple mascot, is the one warm, playful voice; the UI around Pal stays formal. Controls feel soft and sure: pill buttons, rounded tiles, an iOS-like motion that starts fast and settles softly, never bounces.

The landing page is the one place the desk gets a stage: a plum-glow panel where a paper diary turns into tonight's plan. Inside the app the stage light is off.

Confirmed rejections: the CRM-style light dashboard, the game UI, and the light clean theme. The app is dark-only.

**Key Characteristics:**
- Near-black neutral surfaces, tonal layering, hairline borders.
- One action colour: mint, dark ink text on it.
- Pill controls, 20px tiles, concentric inner radii.
- Geist everywhere, tabular numbers, Nunito only for the wordmark.
- Motion is quick and settling, and fully switchable off.
- Phone-first: bottom tab bar at ≤720px, top pill nav above.

## Colors

A neutral near-black desk with a single mint lamp, plus three solid pastel tiles for headline stats.

### Primary
- **Lamp Mint** (`lamp-mint`): the only CTA colour. Primary buttons, focus rings, links, active tab icon, selected options, progress you're making. Text on it is always Ink, never white.

### Secondary
- **Lavender, Pink and Orange Tiles** (`lavender-tile`, `pink-tile`, `orange-tile`): solid stat tiles only, with Ink text. Never buttons, never borders, never text colour.

### Tertiary
- **Pal Pink** (`pal-pink`): the "Pal" half of the wordmark. Nowhere else.
- **Stage Plum** (`stage-plum`): the radial glow of the landing hero stage and auth panel. Marketing surfaces only.

### Neutral
- **Night** (`night`): page background; also input fill, so fields read as cut into the tile.
- **Desk** (`desk`): tiles, panels, nav pill track, popovers, sheets.
- **Drawer** (`drawer`): rows inside tiles, tags, bar tracks, skeletons.
- **Hairline** (`hairline`): every border, 8% white.
- **Chalk** (`chalk`): primary text.
- **Pencil** (`pencil`): secondary text. Kept readable, not faint.
- **Ink** (`ink`): text on mint and on solid tiles.
- **Danger** (`danger`): errors and destructive actions; error notes sit on a dark red fill (`oklch(0.3 0.08 25)`).

### Named Rules
`accent-color` is mint on `html`, so native checkboxes, radios and range sliders match.

**The One Lamp Rule.** Mint means "do this". If two things on a screen are mint, one of them is wrong.

**The Meaning-Only Rule.** Colour marks meaning (action, subject dot, warning). Decoration stays neutral.

High-contrast mode swaps the neutrals for pure black/white steps and thickens borders to 2px; design for both.

## Typography

**Display Font:** Geist (with system-ui)
**Body Font:** Geist (with system-ui)
**Wordmark:** Nunito 900

**Character:** One sans for everything keeps the desk quiet; weight and tight tracking do the hierarchy. Nunito's round heaviness is reserved for the GrindPal name, where it echoes Pal.

### Hierarchy
- **Display** (650, `clamp(40px, 4.8vw, 62px)`, 1.02): landing hero only. Landing section heads step down to `clamp(30px, 3.6vw, 40px)`.
- **Headline** (680, 34px / 30px on phones, 1.08): page titles inside the app.
- **Big numbers** (650, sized per tile, 1.0, -0.03em): stats, timers, counts. Always tabular.
- **Title** (650, 18px): tile titles.
- **Body** (500, 15px, 1.45): copy, inputs, buttons (600). Landing lede is 19px at 52ch.
- **Label** (600, 13px, Pencil): form labels; tags and notes at 12px.

### Named Rules
**The Tabular Rule.** Every number is tabular (`font-variant-numeric: tabular-nums` on the app root) so timers and counts never jitter.

**The Balanced Head Rule.** Headings use `text-wrap: balance`, paragraphs `pretty`. No eyebrow labels above headlines, no italic accent word.

## Layout

A centred column, max 1240px, 24px side padding, sections 28px apart. Content sits in a 12-column grid with 16px gaps; below 900px every tile spans full width. Tiles group related content; inside a tile, grouping is by spacing and Drawer rows, not nested cards.

- **Desktop (>1180px):** logo left, centred pill nav with a sliding white indicator, the ⌘K search button and Ask Pal right.
- **Mid (721–1180px):** one-row nav, wordmark hidden, extra items folded into More.
- **Phone (≤720px):** top keeps logo and Ask Pal; navigation moves to a floating bottom tab bar (Today, Diary, Study, Focus, More) with a tinted mint pill. Page padding 16px, bottom padding clears the bar plus safe area. Selects become bottom sheets; the Ask Pal panel rises from above the tab bar.
- Large-text mode zooms the app 1.15×; layouts must survive it.

## Elevation & Depth

Depth is tonal first: Night → Desk → Drawer, each step a little lighter, separated by 8% hairlines. Shadows are rare and structural, used for things that float above the page.

### Shadow Vocabulary
Everything that floats gets **three layers**, never one big fake shadow: a soft ambient shadow, a tight contact shadow and a 1px top-edge highlight.
- **Float** (`--float`: `0 24px 48px -12px oklch(0 0 0 / .5), 0 2px 4px oklch(0 0 0 / .3), inset 0 1px 0 oklch(1 0 0 / .06)`): sheets, popovers, the phone tab bar, Ask Pal, the ⌘K palette, confirm dialogs, toasts.
- **Float small** (`--float-sm`): the dashboard hero tile, the pinned Save button on phones, the selection toolbar, pull-to-refresh.
- **Scrim** (`oklch(0 0 0 / .4–.5)`): behind sheets, the More menu, Ask Pal and ⌘K.

### Named Rules
**The Flat Desk Rule.** Tiles sit flat. Only things that float (popovers, sheets, panels, the one hero tile) get a shadow.

The only glow allowed in the app is the faint mint radial in the corner of the dashboard hero and the cursor spotlight on hoverable cards (7% white). No blurry glow blobs: the landing hero's free-floating plum blob and the focus timer's mint glow were removed in the Dec 2026 redesign; Stage Plum now lives on the landing stage frame itself.

### Gradients
Every gradient interpolates in OKLCH (`linear-gradient(in oklch, …)`, `radial-gradient(in oklch …)`) so midpoints never go grey: the landing stage, the CTA band, the auth panel, the page wipe, skeleton shimmer, progress connectors and the pull-to-refresh ring.

## Shapes

Soft everywhere, nothing sharp. Controls are full pills (999px). Spacing is on a 4-point grid: every margin, padding and gap is a multiple of 4 (an automated pass replaced the old 6/10/14/18/22px values). Tiles are 20px. Inner elements follow the concentric rule: inner radius = outer radius − padding (rows ≈ 10–12px, fields 14px). Phone sheets are 28px on the top corners only; the bottom tab bar is a 32px capsule. Checkboxes are 24px. The one deliberately un-soft shape is the paper diary on the landing stage: 6px corners, a red margin rule, tilted −3°.

## Components

Soft and sure: everything presses in slightly (`scale(.97)`), settles with `cubic-bezier(.32, .72, 0, 1)`, and never bounces. The Dec 2026 redesign removed every overshoot curve (`cubic-bezier(.34, 1.56, …)`, `bounce > 0`, low-damping springs). Only `transform`, `opacity` and `clip-path` animate. A running focus session hides the nav, footer and side panels and the ring fills smoothly; pause ⇄ play morphs its icon. Skeletons crossfade into content; AI waits show skeleton lines shaped like the answer (`Pending`), not spinners. Diary read-back items arrive in a stagger, with unreadable lines flagged first.

### Buttons
- **Shape:** full pill (999px), min-height 46px (landing large: 56px).
- **Primary:** Lamp Mint fill, Ink text, 600 15px, 0 20px padding.
- **Hover / Focus:** primary turns white on hover; ghost buttons brighten their border to Pencil. Focus is a 2px mint outline at 2px offset. Disabled is 50% opacity.
- **Ghost:** transparent with hairline border, Chalk text. The default for everything that is not the one action.

### Chips
- **Style:** Drawer fill, Chalk text, 600 12px, pill, 4px 12px. Subject identity is a 10px coloured dot beside the text, not a coloured chip, and never a coloured top or left stripe on the card (removed from Subjects, Study and the Study space header).

### Cards / Containers
- **Corner Style:** 20px.
- **Background:** Desk, hairline border, 20px padding; rows inside are Drawer, min-height 56px.
- **Solid stat tiles:** lavender, pink or orange fill, no border, Ink text.
- **Shadow Strategy:** flat (see The Flat Desk Rule).

### Inputs / Fields
- **Style:** Night fill (cut into the tile), hairline border, 14px radius, 46px tall, 500 15px.
- **Focus:** border turns mint; no glow.
- **Error:** dark red note block below; never red text alone. Phone inputs are 16px to stop iOS zoom.

### Navigation
- **Desktop:** Desk pill track with a white indicator that slides (350ms) and can change direction mid-move; active label Ink, others Pencil, Chalk on hover.
- **Phone:** floating capsule tab bar, mint-tinted indicator, active tab mint with a heavier icon stroke; More opens a two-column grid above the bar.
- **Segmented controls** reuse the same sliding pill.

### Command palette (⌘K)
`src/components/gp/command.tsx`. ⌘K / Ctrl K (or the search button in the top bar, hidden on phones) opens a Desk sheet with every page and the common actions. Go-to items show their `G` + letter shortcut (`G T` Today, `G N` Tonight, `G S` Study, `G F` Focus, `G D` Diary…), which also work anywhere outside a text field.

### Breadcrumbs
`Crumbs` on deep pages (`/study/[id]`, `/exam/[id]`, `/family/[id]`): 13px Pencil, `/` separators, the current page in Chalk and truncated with an ellipsis.

### Empty states
`Empty` (`src/components/gp/empty.tsx`): a Pal mood PNG with `drop-shadow`, one sentence, at most one ghost CTA. Rises 8px into place (off under reduced motion). Used for exams, notes, flashcards, goals, friends, bosses, My work, Study space papers and topics, and the family list.

### Hold to confirm
`HoldButton` for destructive actions (delete account). A danger-tinted fill grows under the thumb for 1.2s and drains if released; Enter/Space work too. Under reduced motion it becomes "press again to confirm".

### Progress connector
`.gp-steps` (setup, diary scan): numbered dots joined by a 4px line that fills in mint as each step completes. The current step's label shows under it.

Page pattern (Tonight, Learn, Papers, Subjects, Schedule, Work, Study, Goals): one mint button per screen, every other header action ghost. Secondary explanations and options fold into a `details.t.lr-modes` / `.lr-opts` disclosure (open by default only when the page is empty). Stat rows use `.pg-stats` (2×2 under 900px) with at most two pastel tiles (Progress shows study time and homework; overdue stays on Desk). Numbers use `.num` and sit right-aligned. Loading shows layout-shaped `Skeleton`s, empty lists show `Empty` with one action. Work rows add `SwipeRow` on phones (left: delete with undo toast, right: done); every swipe action also has a visible button.

### Forms
Labels sit above fields or float (`.au-float` on every auth form, including forgot and reset password: the label shrinks above the text on focus or once typed). Inputs are 16px+. Errors appear under the field in plain words. On sign-up the password rules tick off live. Disabled buttons carry a `title` that says what's missing. On phones the Settings password Save is pinned above the tab bar.

### Swipe and pull
Task rows on My work swipe on phones (`SwipeRow`): left reveals Delete (with Undo toast), right reveals Done, in proportion to the swipe. Today has pull-to-refresh on phones. Long lists use `content-visibility: auto` to skip off-screen work.

### Selection toolbar
Selecting text in a note shows Highlight (`==…==`), Make a flashcard (a "term: meaning" selection, by rules) and Ask Pal (opens the panel with the text ready).

### Pal
The mascot carries mood: grind, focus, done, panic, sleepy, thinking (plus hyped, worried and more in the animated SVG). Each mood has its own idle motion (bob, breathe, shake, droop), all of it off under reduced motion. Pal appears on the dashboard, above the focus timer, on success and empty states, and as the landing coach. Hidden on the phone dashboard to save room.

### Progress
Bars are 10px pills on a Drawer track that grow in (600ms). Rings and big numbers count up. Skeletons shimmer in Drawer tones and match the final layout so nothing shifts.

## Do's and Don'ts

### Do:
- **Do** use mint for exactly one action per view, with Ink text on it.
- **Do** group with spacing and Drawer rows before adding another tile.
- **Do** keep inner radius = outer radius − padding.
- **Do** keep every touch target at least 44px (buttons and inputs 46px).
- **Do** make every animation respect both `prefers-reduced-motion` and the in-app `gp-reduce` toggle.
- **Do** show loading skeletons that match the final layout, and update optimistically.
- **Do** write specific headlines ("Your school diary in. Tonight's plan out.").
- **Do** keep every spacing value on the 4-point grid and give floating things the three-layer `--float`.
- **Do** right-align and tabulate number columns (leaderboard points, ranks) with `.num`.
- **Do** phrase public-page section heads as a student's question with a one- or two-sentence answer under it.

### Don't:
- **Don't** bring back the CRM light dashboard, the game UI or any light theme.
- **Don't** put eyebrow labels or pills above headlines, or italicise one word in a headline.
- **Don't** put arrows on every button, sparkle icons or blurry glow blobs.
- **Don't** use cream backgrounds or Instrument Serif.
- **Don't** use coloured left-border cards (the planner's class chips are the one exception).
- **Don't** line up three identical icon cards, number sections "01", or invent stats.
- **Don't** put everything in a card, or fade sections in on scroll.
- **Don't** use the pastel tile colours for buttons, links or text.

### Public pages
The About page's three promises are one Desk tile of question-and-answer rows (`.ab-qa`), not three pastel cards. `/pal` (dev only) shows Pal's moods with the wordmark and sentence-case labels.
