# UVT-28 — The brand packs in `shared/brand/`

## Intent

Name Graphics keeps its brand packs, one for no organisation and one for
the University, in its own `brands/`, its University pack a changed copy
of the brand UVT-27 put in `shared/brand/uon/`. The owner said yes on
2026-12-24 to the packs moving to `shared/` (PLAN-20, PLAN-23). This item
puts them there, the University's two versions made one, so that VNG-17
can switch Name Graphics to them and delete its own.

## Acceptance criteria

- `shared/brand/` holds the neutral pack and the University's, each with its `pack.json`, `tokens.css`, `typeface.css` and `README.md`, and what reads a pack for a build and for a test; nothing there imports from a tool.
- `shared/brand/uon/tokens.css` answers to both names of the band's class and of the logo's sizes, every colour, face and size as before; its new digest is named by a decision. The logo, Lora Bold and its licence are untouched.
- Every test Name Graphics has of its packs runs here too, and each check of its two readers is kept.
- The pages that read `uon/` today are drawn as before, their built files compared one by one, each difference explained.
- Name Graphics, tried on these packs in a throwaway copy, passes its own build check, its neutral build carrying nothing of the University's, both builds' colours, logo and font as before.
- The packs' own graphic styles and the type `GraphicStyle` come last, once VNG-7 has settled them.
- It lands after VH-260 and VNG-7 (its stages 1 to 4: UVT-28.A2) are on `main` and the owner has said yes to the University's pack there (2026-12-24, 02:15).

## Now

Updated: 2026-12-25

Next step: none; every criterion is met. VNG-17 switches Name Graphics to these packs and deletes its own.

Open question: none

## Context and sources

- [PLAN-20, PLAN-23 and UVT-28's decision](../decisions.md)
- [The packs' guide](../../shared/brand/README.md)
- [The University's pack](../../shared/brand/uon/README.md)
- [The digests](../../scripts/shared-brand.test.mjs)

## Notes

- 2026-12-24 — Stage 1. Codex blocked it twice, each time with a sheet the tests would have passed wrongly, never one of today's: Name Graphics' check that no pack sets a Carbon token had been left behind (`name-graphics/test/carbon-theme.test.ts`), a rule nested in `:lang(zh)` hid what it set, and a space CSS does not count hid a declaration. Each is refused now, with a test, and Codex's second recheck found the last case closed. It blocked once more, on a sound file with a byte-order mark being refused: a loud failure and no harm to a user, put right in one line and not sent back.
- 2026-12-24 — The trial. Name Graphics was built from these packs in a throwaway copy: `name-graphics/scripts/brand-packs.mjs` re-exports `packs.mjs`, `check-build.mjs` takes `packMarks`, `faceFamilies` and `colour` from it, `app.css` imports `@brand/typeface.css` before `@brand/tokens.css`, `brands/` deleted, the two `styles.ts` beside the shared packs. That is what VNG-17 has to do, with `name-graphics/test/check-build.test.ts`'s sample packs given a `typeface.css`. Its own build check passes there: the neutral build carries nothing of the University's, and the University's build all of its own. The neutral script and stylesheet are as before but for the build id; the University's differ by the logo's path in the script and, in the stylesheet, the second names. A first run named "UoN" in the neutral build: the copy borrowed this checkout's `node_modules`, so its source map held the folder's name, `UoN-Video-Tools-work`; with its own it does not.
- 2026-12-24 — For stage 2: the University style's tests that use Name Graphics' drawing code (`drawingOf`, `opacityAt`, the output sizes) cannot come here, since `shared/` imports no tool. The numbers' tests come; those stay in Name Graphics, reading the shared pack, VNG-17's to place.
- 2026-12-24 — Stage 1 brought up to `main` at `09773f58`, VNG-7's stage 4 on it (its stage 5, checks, and its close are still to come: UVT-28.A2) and the owner's yes to the University's pack recorded (02:15). VNG-7 changed nothing stage 1 copied but the two `styles.ts` files, stage 2's. UVT-26 had: RE in Schools' header is now the page kit's, which falls back to its own 16 px and 24 px where a page names no `--brand-logo-clear` or `-inset`, and the pack's second names would have made them 12 px and 20 px. RE in Schools now names the kit's two itself, so its header is drawn as before.
- 2026-12-24 — The trial again, on that `main`: VNG-17 has more to repoint than the first trial found. VNG-7's `name-graphics/scripts/check-styles.mjs` reads each pack's `styles.ts` by path and `name-graphics/scripts/check-files.mjs` the neutral pack's alone, as `name-graphics/src/config/styles.ts` does. With those repointed, Name Graphics' own build check passes on the shared packs.
- 2026-12-25 — Stage 2 and the close. `shared/brand/graphic-style.ts` and each pack's `styles.ts` are Name Graphics' at `84553f17`, only their comments and import paths changed. Of the University style's tests, those of its numbers came here; three stay for VNG-17 to keep in Name Graphics, reading these files: the order `offeredStyles` gives, the words as `drawingOf` places them, and the fade's frames (`frameCount`, `opacityAt`). So do `graphic-drawing.test.ts`'s and `text-fit.test.ts`'s, which test its code on the neutral style. The contrast over any picture and the whole pixels at half size are asked of every pack's styles, in `graphic-style.test.ts`, and the logo's square against its file in `shared/brand/uon/brand-rules.test.ts`. Until VNG-17 nothing compares the two copies.
- 2026-12-25 — Codex on stage 2: BLOCK on three gaps in the new `graphic-style.test.ts` (two packs named by hand, alpha bytes unseen, Dark bar's top edge unchecked), each mended with a case that shows it; its recheck of `c163a74c`: PASS.
- 2026-12-25 — VNG-17 switched Name Graphics to these packs and deleted its own, so wish UVT-28.1 is paid: the old reader, which let a nested rule pass, is gone.
