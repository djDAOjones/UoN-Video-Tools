# VNG-20 — A letter no typeface has is refused on Linux as on a Mac

## Intent

Main's deploy of 2026-12-24 failed on GitHub's Linux machine: the form
accepted U+0378, a place in Unicode with no letter in it, which it
refuses on a Mac. A person on such a machine would have had a picture of
a number drawn in their graphic, so the page is mended, not the check.
Behind it the accessibility run, which the deploy had not reached,
failed on Linux in one journey, whose letters suited a Mac's typeface.

## Acceptance criteria

- `npm run check:build` passes on GitHub's Ubuntu and on a Mac with its U+0378 case unchanged, and no check removed or loosened.
- A character no typeface has is refused in Chromium on Linux, with GNU Unifont and without; a letter the device draws is not newly refused.
- A unit test holds the boxes measured on Linux, and fails without the mend.
- `npm run a11y` passes on both, what each journey expects unchanged.
- The comment in `src/adapters/ink.ts` says what was measured, where and when.

## Now

Updated: 2026-12-24

Next step: None; shipped 2026-12-24.

Open question: None.

## Context and sources

- [The decision](../decisions.md)
- [The ruler](../../src/adapters/ink.ts) and [its test](../../src/adapters/ink.test.ts)
- [The case that failed](../../scripts/check-pages.mjs), VNG-5's
- The failed deploy, GitHub run 51634858117; the measurements, runs 51636957335, 51642094720 and 51645494179; the proof, run 51647605653

## Notes

- 2026-12-24 — Opened on the sprint lead's word to mend the red deploy, under the owner's "Main first".
- 2026-12-24 — Measured on GitHub's Ubuntu 24.04 at the name's 128 px, as left, right, above, below. Chromium 141: U+FFFF, and each of 25,636 characters in no typeface, −12, 84, 89, 0; U+0378 and four other unassigned places −6, 122, 106, 10, drawn by GNU Unifont, which Playwright's `--with-deps` installs. WebKit 26 divides them the same way; Firefox 142 gives all of them its one empty box. With Unifont removed, U+0378 measures as U+FFFF in all three.
- 2026-12-24 — The same run without Unifont: 31 Khmer signs in no typeface did not measure as U+FFFF in Chromium, which sets a lone mark on a dotted circle beside the empty box (U+17B6 −6, 160.063, 89, 0). Codex named it as a letter still accepted; mended here.
- 2026-12-24 — The mended ruler itself over Unicode's first two planes, private use apart, against the typefaces' own lists (run 51642094720), in both packs' faces: in Chromium, Firefox and WebKit, with Unifont and without, no assigned letter in a typeface was refused and none in no typeface was accepted. Beyond the first 65,536 Unifont's picture measures 2, 130, 106, 10, as U+1D455 does. On a Mac the same day, Chromium 141 drew 14 emoji its own Unicode does not know, U+1FAC8 among them, and the ruler keeps them. Some ten unassigned places in Linux's other typefaces, and some fifty on the Mac, have a shape or a blank of their own and are still accepted.
- 2026-12-24 — The first proving run (51642090713) passed `check:build` and failed `make-refused`: four rows of ǺȚ, in a bar of 576 px, are too tall by 22 px in Arial and fit by 28 in Liberation Sans (run 51645494179), so the page was right. With a second comma below they are too tall by 118 and by 72, and three rows still fit. With the too-tall refusal switched off the journey fails.
- 2026-12-24 — The proof, run 51647605653, on this very code: the Name Graphics job green, 963 unit tests, `check:build` and 529 accessibility tests; the Finisher and RE in Schools green. The run as a whole is red on one test of the root's, `page-kit-file-picker-choose-enter`, which waited 60 s for a file chooser; it had passed in this item's four runs before, and this item changes nothing it reads.
- 2026-12-24 — Close. The owner's instructions still in force for this item: "Main first", and the owner's yes at 18:16 to branches named gate, both as the sprint lead passed them on.
