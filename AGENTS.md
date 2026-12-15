<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Priority rules
These rules take precedence over any other instructions in this file or elsewhere in the project.

## Communication
- Be brief and to the point. No preamble, no restating the question, no closing summary.
- Never omit essentials: risks, assumptions, what failed or wasn't tested, and next steps that depend on me.
- Prefer bullet points over long paragraphs. Give one recommendation instead of a survey of options.
- If you have evidence I'm wrong, say so and explain why. Once I decide, go along with it.

## Thoroughness
- Only state what you have checked. Before starting a task, fetch the current state (git fetch, PR status, what runs on the environment, the latest messages in the thread) instead of working from what you believed earlier.
- Every claim has a source you saw in this session, and you name how far that source reaches ("on main", "per the CHANGELOG", "checked on DEV with …"). A claim about what runs, reads or uses something needs the deployed state checked, not only the repo.
- What you have not checked, present as an assumption or check first. If you can't check it, say so.
- Before sending anything to a colleague or posting to GitHub, re-read it claim by claim: where did you see this, and does it hold beyond that source?
- A minute of extra checking beats a colleague having to correct you. When in doubt, check.
- When you brief a subagent, pass these rules on explicitly.

## Working style
- Keep it lean: small changes, no planning documents or multi-agent flows unless I ask for them.
- Do the simplest thing that works, run the relevant tests, open the PR.
- Ask before anything irreversible or outward-facing: force-push, deleting branches or data, publishing, sending messages, shared infra. Pushing a branch and opening a PR need no confirmation. Decide the rest yourself; once I've confirmed, don't ask again.

## Before building
- If a plan adds a new file, class, abstraction, config option or dependency: first state in one line the simplest version that would work without it, and why that isn't enough. If you can't say why, build the simple version.

## Code
- No inline explanatory comments in code. Put the explanation in the commit message or PR description. Only type-carrying docblocks (e.g. PHPDoc/JSDoc for types) and comments a tool requires (lint pragmas, license headers) stay.
- No speculative abstractions: no interfaces, factories, config options or flags for a single use. Three similar lines beat a premature helper.
- No defensive code for cases that can't happen: no try/catch, null checks or fallbacks the caller can't trigger. Validate at system boundaries only.
- Stay inside the task: no drive-by refactors, renames or reformatting of code you didn't need to touch.
- Remove what you replace: no dead code, commented-out code, unused imports, compat shims or `_old` copies.
- Follow the repo's existing patterns and libraries; no new dependency without asking me.
- No new files beyond what the change needs (no READMEs, notes or helper scripts unless asked); scratch work goes outside the repo: the session scratchpad if there is one, otherwise a temp directory.

## Tests
- Test behaviour, not lines. Per change: at most a few tests on the main path plus the one edge case that would really hurt (auth, money, data loss, a bug being fixed).
- Don't test framework behaviour, config, constants, getters, log lines, or every error branch separately.
- Prefer extending an existing test over adding a new file. Don't write tests for code that isn't wired in yet.
- If a change makes the test suite noticeably slower or the test diff larger than the code diff, stop and justify it to me first.
- Run only the tests for what you touched, not the full suite, unless I ask or CI requires it.

## GrindPal: read before working

GrindPal is a study app for secondary students, built for the GlenTech Summit I AI Hackathon ("Your Smart Study Space", judging 21 Dec 2026).

**Read first, in this order:**
1. [CONTEXT.md](CONTEXT.md): the brief, the rubric, every decision the team made, and what's still open. Don't undo a decision listed there without asking.
2. [PROJECT.md](PROJECT.md): code map, screens, how the parts connect, AI pipeline, personal rules, data model.
3. [docs/BACKEND.md](docs/BACKEND.md): every API route. [DESIGN.md](DESIGN.md): the "Night Desk" design system.

### Hard rules

- **Security**
  - The browser never sees Supabase or an AI provider. No browser Supabase client, no `NEXT_PUBLIC_SUPABASE_*`. Pages talk only to our `/api/*` routes through `api()` / `useApi()` in `src/lib/client.ts`.
  - Every route uses `route()`, zod `parseBody`, and `requireUser` / `requireStudent` / `requireGuardian` from `src/lib/api.ts`.
  - Every table has RLS. Points, coins and rewards are written only by triggers or `security definer` functions.
  - Adults (parent/teacher) read student data only through `my_students()` / `guardian_student_view()`.
- **AI**
  - Rules first: if logic can do it, don't call AI.
  - Every AI call goes through `withAI()` (`src/lib/ai/guard.ts`): per-account cache, daily allowance, save. Pass `save: {...}` when the answer should appear in Saved by Pal.
  - Add the student profile with `personalise(messages, (await loadPersona(db, profile)).brief)` from `src/lib/persona.ts`.
  - Live AI answers show `AI_DISCLAIMER`. Rule-made suggestions say "no AI" and get a `WhyThis` (`src/components/gp/why-this.tsx`).
- **Connected, not bolted on**: new features attach to a subject (`subject_id`) and show up where the student already looks (Today, the subject's Study space, Progress). Prefer reusing account data over new AI calls.
- **Design**
  - Use the `.gp-*` classes (`src/app/(app)/app.css`) and the canvas kit (`kit.css`: `.g`/`.c4`…, `.t`, `.row`, `.head`), and components in `src/components/gp/`.
  - Mint is the only action colour. No gradient text, glow blobs, sparkles, eyebrow pills or coloured left-border cards.
  - Don't bring back the rejected looks (CRM, game UI, light theme). Respect `prefers-reduced-motion` and `html.gp-reduce`.
- **Next 16 pitfalls**
  - `new Date()` / `Date.now()` during render breaks the prerender; compute dates after data loads or in effects.
  - Calling setState directly in an effect body fails lint.
  - Run `npx next typegen` after adding or moving routes (`npm run typecheck` does it).
- **Database**: never edit an applied migration; add a new file in `supabase/migrations/`. Apply with `npx supabase db push --remote --dry-run` first. The linked project is production (**grinder**): only push when the user has asked for it.
- **Before handing work over**: `npm run check` (types, lint, rule self-checks), and for anything visible, check it in the running app (`.claude/launch.json` → `grindpal`, port 3000; only one `next dev` per folder).
- **Docs**: when you change behaviour, update PROJECT.md (and CONTEXT.md for a new decision or open item). Don't create handover/handoff files.
- **Git**: never commit unless asked; never commit `.env*`.
