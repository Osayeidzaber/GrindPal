# Handoff: React Bits theming + new components (Dec 10 2026)

> Superseded by [HANDOFF-master.md](HANDOFF-master.md) — read that first; it records what this session finished and what's still open.

## What was done
- **Themed all 10 existing `src/components/rb/*`** to GrindPal tokens: mint CTA, `var(--surface/--raised/--ink)`, pill radius, ≥44px targets, mint focus rings, `.gp-reduce` honoured (not just the OS media query) in Heatwave, StarBorder, SpecularButton, AnimatedContent, LatticeLoader, SpotlightCard, ElasticSlider.
- StarBorder and SpecularButton now resolve `var(--x)` colours in JS (canvas can't read CSS vars).
- **Added 6 from the registry** (`https://reactbits.dev/r/<Name>-TS-TW.json`): FlipCard, SpringCheck, ScrubField, ElasticSlider, CodeSlots, SpotlightCard. All edited to fit (FlipCard is fluid width + separate back colour; SpringCheck has `trailing`; CodeSlots has `mode="alphanumeric"`, 8-char friendly; SpotlightCard has `as`).
- `Segmented` in `ui.tsx` now takes `size`/`className`; colours come from RubberSegment defaults.

## Where each is used
| Component | Used in |
|---|---|
| FlipCard | Flashcards (`learn/page.tsx`) |
| SpringCheck | Pack my bag (`bag.tsx`), Teach Pal gap cards (`teach.tsx`), Diary review rows |
| CodeSlots | Parent/teacher link code (`family/page.tsx`) |
| ScrubField | Weekly subject time (`subject-time.tsx`) |
| LatticeLoader | Diary, Setup, Practice test, Teach Pal, Exam plan, Recall quiz, Ask Pal typing |
| StatusMark | Quiz review, Teach checklist, Setup scan report, Tonight list, Exam topic RAG |
| StarBorder | Dashboard CTAs, Tonight "Start" |
| RubberSegment | `Segmented` + signup role picker (`auth-form.tsx`) |

## Not yet used (ready to drop in)
- **ElasticSlider**: good for Goals target or quiz length (props: `valuePosition="bubble"`, `isStepped`).
- **SpotlightCard**: swap for `gp-tile` on Friends / Subjects cards (`as="article"`).
- Possible next from the registry: SwipeRow (delete goals), WarmTooltip, HoldButton (destructive confirms like Unlink), Counter (replace `CountUp`), SlideCommit.

## Check before shipping (not yet verified)
1. ~~Re-run checks~~ **Done Dec 10 (follow-up session):** `npx tsc --noEmit`, `npm run lint`, all 6 `src/lib/*.check.ts`, `typegen` and a dummy-env `npm run build` all pass after the last edits. Prod server restart still on the user.
2. Visually check on phone (375px) and desktop: CodeSlots width in `.fm-link`, FlipCard in flashcards (drag vs tap), SpringCheck rows in Pack my bag (the old `.bag-row` CSS still wraps them), ScrubField in the Subjects time editor. **Still pending — needs a signed-in session and a visible browser surface.**
3. CodeSlots `status` on the family page is driven by `ok`/`err`; error state clears the entered code (by design of the component) so the user retypes.
4. ~~Update PROJECT.md~~ **Done:** the component table is now in PROJECT.md → "React Bits components", plus the new migrations rows.
5. Nothing is committed. Never commit `.env*`.
6. Rules: mint is the only CTA colour; no glow blobs or sparkle icons; keep colour props hex for canvas-based components (or use `var(--x)`, now supported in StarBorder/SpecularButton).
