# UVT-56 — A progress bar's fill is measured against the track it is drawn on

## Intent

Name Graphics draws Carbon's progress bar with its fill, `--interactive`, on a track of `--border-subtle`. No test measures that pair: in the University pack's dark scheme it reads 2.24:1, under the 3:1 of WCAG 1.4.11, and a palette edit that made the two one colour would pass the gate. The pair is measured in every pack, and the University's dark scheme mended to meet it, so a person can tell how far the bar has gone.

## Acceptance criteria

- `--interactive` on `--border-subtle` is among the pairs of `shared/brand/contrast.test.ts`, 3:1 at the least, for every pack and scheme; it fails first, for the University pack's dark roles alone.
- The University pack's dark scheme meets it, and its borders keep 3:1 against layers 00, 01 and 02.
- The pack's new digest is named by a decision, its README and `scripts/shared-brand.test.mjs`.
- No test deleted, skipped or loosened; every tool's gate green.

## Now

Updated: 2026-12-25

Next step: None; closed.

Open question: None.

## Context and sources

- [The root's decisions](../decisions.md)
- [The pairs a pack is held to](../../shared/brand/contrast.test.ts)
- [The University's pack](../../shared/brand/uon/README.md)
- Name Graphics' item VNG-24, and Codex's design read of 2026-12-25

## Notes

- 2026-12-25 — The proof before the mend: 3 of 306 tests fail, the pair at 2.238:1 in the University pack's dark scheme and on its band in either scheme, which takes the same roles.
- 2026-12-25 — The mend: `--border-subtle` on the dark is the new 55% tint. The fill on it is 3.36:1, and the border 4.26, 3.68 and 3.14:1 on layers 00, 01 and 02. No instruction of the owner's own is recorded for this item; it was opened by the lead under PLAN-45.
