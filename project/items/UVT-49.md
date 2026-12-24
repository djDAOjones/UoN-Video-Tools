# UVT-49 — The file picker's keyboard check fails by chance on Linux

## Intent

The browser check `page-kit-file-picker-choose-enter` failed once on GitHub's Linux machine, waiting a minute for a file chooser that never came, on code that had passed there before. It could turn the deploy of `main` red at random. The owner's standing word: "A test that passes or fails by chance is fixed at its cause the day it is seen."

## Acceptance criteria

- What differs between a pass and a fail is shown on Linux, not guessed.
- The fault is mended where it is, the picker or the check: no longer time-out, no retry, no skip, no weaker expectation.
- The mended check passes on Linux enough times to mean something, beside the old one's rate of failure there.
- No test deleted, skipped or weakened; no new dependency.

## Now

Updated: 2026-12-24

Next step: None; closed.

Open question: None.

## Context and sources

- [This item's decision](../decisions.md)
- [The check](../../tests/a11y/page-kit/file-picker.mjs)
- [The picker, unchanged](../../shared/ui/file-picker.tsx)
- [The item that wrote both](UVT-43.md)

## Notes

- 2026-12-24 — **Assumption:** UVT-49.A1 — opened on the lead's word, to fix at its cause a check that failed by chance on Linux — undo: revert its commits.
- 2026-12-24 — The failure was run 51647605653, in Chromium's headless shell 141, at the check's first pass, with no delay between keys.
- 2026-12-24 — In a failure the page hears the key, its press and a click on the input, all the browser's own and within a user's gesture, then `cancel` at once: a chooser was opened and nobody had asked to be handed it. With nothing asking, 20 of 20 do the same (run 51655275604).
- 2026-12-24 — The order of the messages: Playwright sends the request (`Page.setInterceptFileChooserDialog`) and then the key. In the four failures printed the two were sent about 0.1 ms apart and the key is answered first; in the pass printed, 0.6 ms apart, the request is.
- 2026-12-24 — The probes were on the throwaway branches UVT-49-d1 and UVT-49-d2, under gate/, and are not in `main`.
