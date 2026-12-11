<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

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
