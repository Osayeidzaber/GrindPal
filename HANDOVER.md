# HANDOVER: read this first on the new device

Updated 11 Dec 2026. GrindPal = study app for 12–18 year olds (diary photo → tonight's plan). Hackathon: GlenTech "Your Smart Study Space".

## Read in this order
1. `AGENTS.md`: hard rules (security, Next 16 pitfalls, checks before handing over, never commit unless asked).
2. `PRODUCT.md`: who it's for and what it must do (Impeccable product context).
3. `DESIGN.md`: the visual system ("The Night Desk": dark tiles, mint = the one action colour). Tokens are in `.impeccable/design.json`.
4. `docs/PROJECT.md`: what's built, the code map, and the rejected looks. `docs/BACKEND.md`: every API.
5. `docs/FEATURE-AUDIT-2026-12-11.md`: every feature and whether its UI exists (§2 table).

## Where things stand
- **Code:** large uncommitted tree on `master` (last commit `0345c7a`). Nothing from the redesign is in code yet.
- **Redesign:** a Claude Design canvas holds every page: https://claude.ai/artifact/FJE988c5WE8LW9iYJUrzzX
  - Pages: Public & sign-in, Student app, Parents & teachers, Phone.
  - **Source is saved in the repo:** `design/canvas/`.
    - `project/*.dc.html`: one file per artboard. `project/canvas.json`: the board layout.
    - `body/*.html`: each page's content. `body/*.js`: page-specific logic.
    - `wrap.sh` builds the artboards: `cd design/canvas && ./wrap.sh <Name> "<Title>" <NavKey|auth> <height>`.
    - `gp.css`: the shared kit (tokens plus drawn versions of every React Bits, Cult UI and Magic UI component). It's uploaded to the canvas as an asset; its blob URL is in `wrap.sh`.
  - Mascot art used on the canvas: `public/pal/png/*-256.png`, uploaded as canvas assets.

## User decisions (11 Dec 2026), these override older docs
- **Nav:** the top pill bar feels weird and has too many options. Replace it with a **short pill (Today, Tonight, Study, Focus + Menu) centred in the top bar on desktop**, which **floats at the bottom on phones**, plus a **push-over drawer** holding everything else. The user rejected a bottom dock on desktop.
  - The reference was a reel, "10 app navigations that don't feel like AI slop". It named: shrinks on scroll, floating pill, grows into a menu, swipe between tabs, animated icons, search at the bottom, and push-over drawer.
  - `AGENTS.md` / `PROJECT.md` still describe the old top nav. Update them when the new nav is built in code.
- **Density:** the current site has too much empty space and boring motion. Pages should be fuller bento grids, with lively but not flashy motion. Don't make it sloppy.
- **Use all our React components properly:** `src/components/rb/*` (16), `src/components/cult/*` (8), `src/components/magic/*` (2).
- **Every feature must be included and working.** Example: clicking a calendar day must show the subjects you have that day. The feature list is in `FEATURE-AUDIT` §2, plus the "orphan API" list there.
- Keep the dark look; mint is the only call-to-action colour. No CRM, game or light looks.

## Next steps
1. Finish the canvas: the new nav on every page, plus the missing feature screens. Status is tracked in the checklist below.
2. Once the user approves the canvas, build it into `src/app/(app)/*` page by page, starting with the shell nav (`src/components/gp/shell.tsx`, `app.css`), then Today.
3. After each page: `npx tsc --noEmit`, `npm run lint`, a dummy-env build, and a browser check (dev server on :3000; only one `next dev` per folder).

## Canvas feature checklist
- [x] Dock + push-over drawer on every app page. Click Menu in Play mode: the page slides aside and the drawer holds every destination.
- [x] Ask Pal panel, with the AI disclaimer and daily usage. Opened from the Ask Pal button.
- [x] Planner calendar: clicking a day shows that day's classes (subjects) and what's due. Live in Play mode.
- [x] Notes browser + summarise + note to flashcards (new Notes board).
- [x] Exams list with add/delete/past (new Exams board).
- [x] Pack my bag, coach "Plan it", get-started checklist, AI usage chip, undo toast (Today).
- [x] Subject edit (name, colour, target, target grade, delete, remove topic); unfriend and sent requests; mark weight and what-if; goal edit/finish/delete.
- [x] 404 and error pages.
- [ ] Phone boards (PhoneToday/Tonight/Focus) still show the old 5-tab bar. Move them to the dock and drawer.
- [ ] Prototype interactivity beyond the nav, Ask Pal and calendar (ticks, flips, timers) is drawn but not wired on the canvas.
- [ ] Landing and auth pages keep their own top bar, which is fine for public pages.

## Known issues
- **Nav colour bug:** `.gp a:not(.gp-btn, .gp-logo)` beats `.gp-nav a`, so inactive nav links show mint. Moot once the nav is replaced.
- **Docs out of date:** `PROJECT.md` says tile radius 24 and padding 22; the code uses 20 and 20.
- **Demo needs env vars:** "Try the demo" needs `DEMO_EMAIL` / `DEMO_PASSWORD` in `.env.local`.
- **Before deploying:** set `CLAIM_SECRET`, `DEMO_EMAIL` and `DEMO_PASSWORD` on Vercel.
