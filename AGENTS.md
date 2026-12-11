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

Start with `docs/PROJECT.md`, which covers what's built, the design system, the rejected designs and open tasks. Then read `docs/BACKEND.md` for every API.

- **Users:** three roles in `profiles.role` (set at signup, locked by trigger): student, parent, teacher. Students link adults with a one-time code (`create_link_code` → `redeem_link_code`). Adults never get table access to student data: only `my_students()` and `guardian_student_view()`, which check the link. Student APIs use `requireStudent` (refuses adults); adult APIs live in `/api/family` with `requireGuardian`.
- **Security is mandatory:**
  - The browser must never see Supabase: no client-side Supabase, no `NEXT_PUBLIC_SUPABASE_*`. Talk only to our own `/api/*` routes through `api()` / `useApi()` in `src/lib/client.ts`.
  - Every route uses `route()`, zod `parseBody` and `requireUser`/`requireStudent`.
  - Every table has RLS. Point-awarding writes happen only in triggers or security-definer functions.
- **Keep AI calls as low as possible:** cache, daily quota, at most 2–3 calls per request. If rules can do it, don't use AI.
- **Design:**
  - Dark bento with the `.gp-*` classes in `src/app/(app)/app.css` and the components in `src/components/gp/`.
  - Mint is the only CTA colour.
  - Follow the "avoid / do" rules in PROJECT.md.
  - Don't bring back the CRM, game or light looks. Nav: a short pill (Today, Tonight, Study, Focus + Menu) centred in the top bar on desktop, floating at the bottom on phones (≤720px), plus a push-over drawer with every other page (user decision, 11 Dec 2026). Page layout uses the canvas kit classes in `src/app/(app)/kit.css` (`.g`/`.c4`…, `.t`, `.row`, `.head`).
- **Next 16 pitfalls:**
  - `new Date()` / `Date.now()` during render breaks the prerender. Compute dates only after data loads, or in effects.
  - Calling setState directly inside an effect body fails lint.
  - Run `npx next typegen` after adding or moving routes.
- **Before handing work over:** `npx tsc --noEmit`, `npm run lint`, and a build with dummy `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`.
- **Git:** never commit unless asked, and never commit `.env*`.
