# GrindPal — Full Website Redesign Prompt

> Paste everything below the line into a fresh Claude session opened in `/Users/zabeer/ozhackathon/GrindPal`.

---

You are redesigning **the whole GrindPal website**: the landing page, the auth pages, every app page, the family (parent/teacher) pages, and the error/404 pages. This is a full redesign, not a polish pass. Every screen should come out looking and moving noticeably better. Keep every feature, route, API call and piece of data exactly as it works today.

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

## 0. Read first, then plan

Before you change anything, read these files in full. They are the source of truth and beat anything in this prompt if the two conflict:

- `CONTEXT.md`: the hackathon brief, the rubric and every team decision. Don't undo any decision listed there without asking.
- `node_modules/next/dist/docs/`: this is Next 16, so read it before writing code. Watch for `new Date()` during render and setState in effect bodies.
- `PRODUCT.md`: users (students aged 12–18, plus parents and teachers), purpose, principles
- `DESIGN.md`: the "Night Desk" system, tokens, named rules, the Do's and Don'ts
- `PROJECT.md`, `AGENTS.md`, `CLAUDE.md`: stack, security rules, rejected looks
- `src/app/globals.css`, `src/app/(app)/app.css`, `src/app/(app)/kit.css`, `src/app/landing*.css`
- `src/components/gp/*` (in particular `ui.tsx`, `motion.tsx`, `motion-kit.tsx`, `sheet.tsx`, `select.tsx`, `confirm.tsx`, `shell.tsx`, `reorder-list.tsx`)

Then list every route under `src/app` and write a short plan: for each page, what changes and why. Work one page at a time, starting with the shared system (tokens, then primitives) and then moving to pages. Don't build the whole thing in one pass.

## 1. Hard constraints (do not break)

- **Dark only.** No light theme and no theme toggle. The CRM-style light dashboard, the game UI, the merged top bar and bottom-only nav were all rejected and must not come back.
- **The One Lamp Rule.** Mint (`oklch(0.88 0.08 180)`) is the only action colour, with Ink text on it. One mint thing per view.
- **Fonts stay.** Geist everywhere, Nunito 900 only for the wordmark. No new fonts. Numbers stay tabular.
- **Banned:** eyebrow pills over headlines, an italicised accent word, arrows on every button, sparkles, glow blobs, gradient text, coloured left-border cards, three identical icon cards, "01"-numbered sections, invented stats or testimonials, emoji as decoration, fade-in-on-scroll sections, purple "AI slop" gradients. Stage Plum is allowed only on the landing hero and auth panel.
- **The product reads as a calm study app, not a game.** XP and Pal encourage; they never take over the screen.
- **Security does not change.** The browser never talks to Supabase or the AI provider. Keep `route()`, zod and the `require*` guards, and don't add client-side data calls.
- **Accessibility:** `prefers-reduced-motion`, the in-app motion-off pref, high-contrast mode (pure black/white steps, 2px borders) and large-text mode (1.15× zoom) must all still work on every redesigned screen. Every animation below needs a reduced-motion fallback.
- **Phones are first-class.** At ≤720px there is a bottom tab bar (Today, Diary, Study, Focus, More), selects become bottom sheets, and every layout respects the safe area.
- Remove the stale light palette in `globals.css` `@theme` (`#faf8ff`, `#5003c0`, …) if nothing still uses it, or remap it to Night Desk tokens.

## 2. Visual foundation

Apply these across the whole site:

1. **4-point spacing.** Every margin, padding and gap is a multiple of 4. Audit and replace stray values such as 10px or 14px.
2. **Concentric radii.** Inner radius equals outer radius minus padding. For example, a 20px tile with 8px padding gets 12px inner rows. Fix every nested rounded element.
3. **Surface elevation instead of shadows.** Night → Desk → Drawer, each a step lighter. Anything that floats (sheets, popovers, the tab bar, the Ask Pal panel) gets three-layer depth: a soft ambient shadow, a tight contact shadow and a 1px top-edge highlight (`inset 0 1px 0 oklch(1 0 0 / .06)`). Never use one big fake shadow.
4. **Colour balance, 60-30-10:** about 60% Night/Desk neutrals, 30% Drawer, Chalk and Pencil, and 10% for mint and meaning colours.
5. **Alpha borders.** Hairlines are translucent (8% white), so they blend on any surface.
6. **Tinted greys.** Neutrals keep the slight 285° hue. Don't use pure grey.
7. **OKLCH everywhere.** Gradients (the landing stage, progress fills, the page wipe) interpolate in `oklch` (`linear-gradient(in oklch, …)`) so their midpoints never go grey. Every shade of a colour keeps the same hue. Tone brand colours down slightly on dark surfaces.
8. **`accent-color` set to mint**, so native checkboxes, radios and range sliders match the brand.

## 3. Typography and hierarchy (same fonts)

- Use size and weight to make one thing per screen clearly the most important. Body text stays regular (500), and bold is used rarely.
- Large headings get a tight line height (1.02–1.1) and slightly negative tracking. Body text gets 1.45–1.6. Small uppercase labels, where used, get +0.04em tracking.
- Use contrast levels for meaning: Chalk for primary text, Pencil for supporting text. Pencil must stay readable at WCAG AA.
- Proximity sets structure: related text sits close together and groups sit apart. A heading has more space above it than below. Use spacing, not extra borders.
- Left-align long text and never centre paragraphs. Labels are in sentence case. Mixed text sizes on one line align on the baseline.
- Right-align numbers in tables (grades, the leaderboard, progress) so the digits line up.
- Add `text-underline-offset` to links. Use hanging punctuation where it applies. Truncate with an ellipsis and a tooltip, never by clipping.

## 4. Components and patterns

- **Buttons:** one obvious primary action per screen (Hick's law), and never two buttons that look equally important. Labels say what happens ("Build tonight's plan", not "Submit"). Destructive actions sit away from Save. Disabled buttons explain what's missing on hover or tap.
- **Forms** (auth, setup, settings, goals, exams, timetable):
  - Labels sit on top of fields, or float and shrink when the field has focus. Never use placeholder-only labels.
  - Input text is at least 16px so iOS doesn't zoom.
  - Inline validation runs as the user types. On signup, the password rules tick off live.
  - Errors appear under the field in plain words.
  - Birth dates use a single numeric field that shows the computed age, not a calendar.
  - Replace small radios with hittable toggles or segmented controls.
  - On phones, pin the Save button to the bottom where the thumb is.
  - Keep the field being typed in visible above the on-screen keyboard (`scrollIntoView`, `100dvh`).
- **Progressive disclosure:** advanced options (settings, exam plans, what-if) stay hidden until they're needed.
- **Command palette (⌘K)** covering pages and common actions, with shortcuts shown next to each item (recognition over recall).
- **Empty states:** every list (tasks, notes, flashcards, exams, friends, goals) gets a Pal mood illustration, one sentence and one CTA. When the last item is removed, the empty state animates into its place.
- **Custom 404 and error pages** in the Night Desk style, with sleepy or panic Pal and a way back to Today.
- **Breadcrumbs** on deep pages (`study/[id]`, exam detail).
- **Avatar stacks** (friends, family) are ringed in the background colour.
- Images use `object-fit: cover`, and Pal cutouts use `filter: drop-shadow`, not `box-shadow`.

## 5. Motion and micro-interactions

Motion should be quick and settling: iOS-like, fast in with a soft landing, and never bouncy enough to feel like a game. Use the existing `motion`, `gsap` and `@formkit/auto-animate`. Only animate `transform`, `opacity` and `clip-path`.

- **Skeletons instead of spinners** everywhere (settings, study, learn, goals, papers, progress, subjects, focus…). Each skeleton matches the real layout and crossfades into the content. It should never flash.
- **Optimistic UI:** ticking a task, completing a flashcard, adding a note or sending a friend request updates instantly and rolls back with a toast if the request fails.
- **Task completion:** keep the existing mint tick burst as a small particle celebration. Add a satisfying checkbox: the border traces, then the tick draws in, with a strike-through on the task.
- **Progress indicators** (onboarding/setup, diary scan steps, exam plan): each completed step connects to the next with a filling line, so progress feels continuous (goal-gradient effect).
- **Diary scan review:** items appear in a stagger as the AI reveals what it read. Unreadable items are clearly flagged, never hidden.
- **Hold to confirm** for destructive actions (delete account, clear data, remove a subject). It fills under the thumb and cancels if released early.
- **Swipe actions** on task and note rows on phones: the action is revealed in proportion to the swipe, and swipe-to-delete has undo.
- **Elastic overscroll** at the ends of long lists, plus pull-to-refresh on Today on phones.
- **Shared-element transitions:** a subject or exam card expands into its detail page.
- **Segmented controls and nav** keep the existing sliding pill (`useSlidingPill`).
- **Animate changes** that would otherwise be missed (change blindness): streak count, XP, timer state, leaderboard moves.
- **Floating toolbar** on text selection in notes (highlight, make a flashcard, ask Pal).
- **Focus timer:** the ring fills smoothly, and pause/resume morphs the icon.
- **Copy buttons** (link code, share) flip to "Copied" and back.
- **Landing hero:** one memorable entrance. The Pal logo plays, then the diary-to-plan stage frame expands into the hero. Respect reduced motion. Keep the existing circular page wipe from the click point.
- Trigger actions on `pointerdown` where it's safe, and prefetch routes on hover or touch start.

## 6. Performance (it should feel instant)

- `next/image` with WebP/AVIF at the right sizes, blur placeholders, and lazy loading below the fold. Pal PNGs come in 256/512/1024, so serve the right one.
- Preload Geist and Nunito as WOFF2 via `next/font`, with metric-matched fallbacks so text never shifts.
- No layout shift: reserve space for images, skeletons and async content.
- Debounce search inputs and cancel stale requests, so old results never overwrite new ones.
- Virtualise long lists (flashcards, notes, the leaderboard).
- Show cached data first, then revalidate in the background.
- Defer non-critical scripts. Keep each page light.
- Check for N+1 queries in the API routes the redesigned pages call, and confirm that searched or sorted columns are indexed (the migration in `20261216000000_indexes_ai_day.sql` covers some of this; add a new migration if needed, and never edit applied ones).

## 7. SEO, public pages only (`/`, `/about`, `/pal`)

Short descriptive URLs, real `alt` text, metadata and Open Graph tags, structured data (`SoftwareApplication`), a `robots.txt` that doesn't block AI crawlers, and a `sitemap`. Headings are phrased the way a student would ask a question, with a one- or two-sentence answer underneath. Add an FAQ at the end of the landing page. Don't invent stats or quotes.

## 8. Per-page focus

- **Landing:** Diary photo → tonight's plan is the whole story. There's one CTA, and it's bigger than feels normal. A demo login stays prominent.
- **Today / Tonight / Dashboard:** answer "what do I do now?" in under a minute. Next-up is the one mint action.
- **Diary / Scan:** the photo-to-review-to-confirm flow, showing what the AI read and what it couldn't.
- **Study, Learn, Papers, Exam, Subjects:** clear hierarchy and mastery bars, with tables right-aligned.
- **Focus:** a distraction-free full-height timer (`100dvh`).
- **Friends, Play, Progress, Goals:** totals only, never content. Stats sit in pastel tiles with Ink text.
- **Settings:** grouped with progressive disclosure, a pinned save on phones, and hold-to-confirm on delete account.
- **Auth and Setup:** the plum stage panel, floating labels, live password rules and a stepped progress connector.
- **Family:** a calm read-only view of the student's totals.

## 9. Process and done criteria

1. Redesign tokens and primitives first, then pages in order of importance: landing, Today, Diary, Focus, Study, then the rest.
2. After each page, run `npm run check` (typecheck, lint, rules). Preview it in the browser at 375px and at desktop width, and in reduced-motion, high-contrast and large-text modes. Use the demo login.
3. Don't remove or rename features, routes or API contracts. If a change would need that, stop and ask.
4. When you're finished, update `DESIGN.md` to match what shipped.
5. Only report back once **every** page is done and verified. Give a short page-by-page summary with before and after screenshots.
