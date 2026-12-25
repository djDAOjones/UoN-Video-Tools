# VNG-2 — Brand packs: neutral and UoN chosen at build time, and the check that the neutral build carries no UoN

## Intent

The rules say brands are packs chosen at build time and the neutral
build carries no University name, logo, typeface or colour, "and the
gate proves it". Today the page imports the neutral pack by its path and
nothing proves the rule. This item makes the pack a build-time choice,
adds the UoN pack beside the neutral one, and puts the neutral build's
check in the gate, before VNG-5 and VNG-6 draw anything against one brand.

## Acceptance criteria

- Starts after the Finisher's VH-129 ships (PLAN-16); the wait is lifted from the backlog line with the evidence of its close on origin's main.
- A pack is a folder under `brands/`, holding `pack.json` (its organisation's name, its logo's text alternative, the words no other build may carry), `tokens.css` (its palette, colour roles in light, dark and `.on-brand`, faces and logo geometry), `assets/` where it has any, and `README.md`. Every folder under `brands/` is a pack, and one without its `pack.json` or `tokens.css` stops the build and the check. The build picks one: a plain build, the dev server and the tests take `neutral`; `npm run build -- --mode uon` and `npm run dev -- --mode uon` take `uon`; a mode naming no pack stops the build. Nothing outside `brands/` names a brand, no script included, and adding a pack is a folder, no code change.
- The page reads the active pack through one alias, `@brand`, for its tokens and its logo's URL, and the pack's data through one injected, declared value; a pack's licence files are emitted beside its assets; it draws the pack's logo in the header band where the pack has one, with its text alternative, and nothing there where it has none. The neutral build's page is unchanged: the gate's reviewed snapshot and journeys stand.
- The UoN pack is the Finisher's UoN brand, copied, not shared (the parent's UVT-6.13 and wish VNG-11.4 keep the shared pack): its palette and roles from the Finisher's UoN tokens, the band's class `.on-brand`; copied at `8fe61fa3`, as the brief's Constraints ask; its logo, Lora Bold and Lora's licence copied byte for byte from the Finisher's brand assets, their provenance and SHA-256 in its README; Lora for headings and Arial for the body, no face fetched; the logo 62 px high, 12 px clear, 20 px in.
- The pack owns colour and typeface in every pack: the Carbon theme takes the pack's roles and faces, never the reverse; the brand's and Carbon's token systems are not collapsed. `test/contrast.test.ts` and `test/carbon-theme.test.ts` run for every pack, the UoN pack's own rules (no black text, no pure white ground) asserted for it.
- `npm run check:build` builds every pack at the Pages base path in a temporary folder, checks each as today, and holds the neutral build's shipped files, source maps included, to carry nothing of any other pack, its marks read from that pack alone: none of its words or its palette's prefix, none of its palette's colours but white and black, none of its faces, none of its asset files by their bytes, base64 or text; each other pack's build carries all of its own and its licence, so the check cannot pass on a detector that finds nothing, and the check fails with no pack beside the neutral one. The base path is set aside only where it begins an asset's address. Failure cases in `test/check-build.test.ts`. A source map's sources are scanned as paths from the repository's root, so the build machine's folders are not mistaken for the build's content.
- `npm run a11y` green at AAA on the neutral build, whose page is unchanged; `npm run a11y:extended` not run (the owner's). The UoN build's page gains the logo, which ends the owner's temporary VoiceOver exception for it, so it ships only after the owner's re-ruling and its own run, a wish line.
- No test deleted or skipped; `node tools/check.mjs` 0 failures; each step's Checked line; the digest rules applied named at close (wcag-2.2-aaa, carbon).

## Now

Updated: 2026-12-02

Next step: None.

Open question: None.

## Context and sources

- [The brand packs](../../../shared/brand/README.md)
- [The UI standards](../../UI-STANDARDS.md)
- [The build check](../../scripts/check-build.mjs)
- [The contrast test](../../../shared/brand/contrast.test.ts)
- The Finisher's UoN tokens: `finisher/src/styles/tokens.brand.css`, until VH-260 deletes it
- [The Finisher's brand assets](../../../finisher/src/assets/README.md)
- [The Finisher's edition check, the pattern](../../../finisher/scripts/check-build.mjs)

## Notes

- 2026-12-02 — Raised by the plan, on the owner's "then close VH-129 and start VGN-2" (2026-12-02, through the orchestrator's brief). VH-129's close, `8fe61fa3`, was on origin's main before the plan's commit, which lifts the wait. Codex's plan review (gpt-6.2-astra, two rounds): an independent colour list, a pack without its manifest, a neutral-only `brands/`, the licence's route, the base path's exemption, no brand-named script, the logo ending the owner's VoiceOver exception for the UoN page; all taken, the shared-first order answered by the brief.
- 2026-12-02 — Step 1, the seam: `scripts/brand-packs.mjs` finds the packs (every folder under `brands/` holding `pack.json` and `tokens.css`), maps Vite's mode to one and reads and holds its `pack.json`; `vite.config.ts` points `@brand` at it and injects its name and logo as `__BRAND__`, declared in `src/vite-env.d.ts`; `src/styles/app.css` imports `@brand/tokens.css`; `src/ui/brand.ts` finds `@brand/assets/logo.svg` by an eager URL glob and `App.tsx` draws it in the band, sized by `--brand-logo-height`, where the pack has one; `brands/neutral/pack.json` names no one. The neutral page is unchanged. `test/brand-packs.test.ts`.
- 2026-12-02 — Step 2, the UoN pack: `brands/uon/` copied from the Finisher at `8fe61fa3`, its tokens from `tokens.brand.css` (the band `.on-brand`, the logo on `--brand-logo-*`, Lora declared by `@font-face` from `assets/`), its logo, Lora Bold and Lora's licence byte for byte with their SHA-256 in its README, `pack.json` naming the University, the logo's text alternative and the words Nottingham and UoN. `vite.config.ts` emits each licence (a `.txt`) in a pack's assets folder beside its assets. `test/pack-tokens.ts` reads any pack's tokens; `test/contrast.test.ts` and `test/carbon-theme.test.ts` run for every pack; the University's rules (no black, no white ground, Nottingham Blue grounds, the logo's geometry) are tested in the pack, `brands/uon/brand-rules.test.ts`, the tests project and Vitest taking a pack's own tests. `npm run build -- --mode uon` builds the page with the logo, Lora and the licence.
- 2026-12-02 — Step 2's review (gpt-6.2-astra, five rounds): the tokens' reader, `test/pack-tokens.ts`, read scoped rules into the light scheme, which the neutral pack's test had done since VNG-1; it now reads each scheme's `:root` rules in the stylesheet's order, each rule alone, measures the band in each scheme as inheriting what the root computed, and refuses what it does not model (a nested rule, `!important`, a property other than a token, a rule it does not measure setting a colour). Neither pack had a false pass as written. The README and the brand-rules test name secondary text and the narrow band's gutter.
- 2026-12-02 — Step 3, the neutral-build check (second writer): `scripts/check-build.mjs` builds every pack, the neutral one plainly and each other by its mode; `packMarks` reads another pack's marks from its folder alone and `brandProblems` fails the neutral build carrying any (in every shipped file's name, bytes and text, its escapes read, a binary's printable bytes and a PNG's text fields, each `data:` URL decoded and searched as a file, source maps' sources from the repository's root), another pack's build lacking one of its own or its licence, and a `brands/` with no pack beside the neutral one; `problems()` passes a font or face only where it is the built pack's own. Failure cases on a made-up pack in `test/check-build.test.ts`. The profile's Gate line names the neutral-build check; decision "The neutral-build check". Codex (gpt-6.2-astra), rounds 12 to 16: eleven false passes on hand-made or Vite-inlined inputs found and fixed with regressions, then APPROVE.
- 2026-12-02 — Closed. The owner's instruction for it still in force, quoted verbatim through the orchestrator's brief: "then close VH-129 and start VGN-2" (2026-12-02; "VGN-2" is VNG-2). None other is recorded. Open after it: VNG-2.1 and VNG-2.2.
