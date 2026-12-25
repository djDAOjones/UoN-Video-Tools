# VNG-25 — The contrast check that ran out of its minute by chance on Linux

## Intent

The accessibility check "contrast: ready-uon-dark" ran out of its 60 s once on GitHub's Linux, on a tree that differs from `main` (e21296cb) only in record files, so it can turn a run red at random. The owner's standing word, as the parent's UVT-49 quotes it: "A test that passes or fails by chance is fixed at its cause the day it is seen."

## Acceptance criteria

- the cause is shown, by a proof that fails without the mend, or by timings measured on Linux where chance cannot be forced
- it is mended at its cause
- no time limit is raised, no retry added, and no test deleted or skipped
- a green Linux run on the final tree

## Now

Updated: 2026-12-25

Next step: None; shipped 2026-12-25.

Open question: None.

## Context and sources

- `tests/a11y/states.spec.ts`, lines 21 to 24: the contrast test (the run's log gives it as line 28)
- `tests/a11y/helpers.ts`, line 72: `page.screenshot` in `pixels`
- [The decision](../decisions.md)

## Notes

- 2026-12-25 — Seen in run 51760015570, job name-graphics: "Test timeout of 60000ms exceeded" in `page.screenshot`; the call log ends "taking page screenshot", "disabled all CSS animations", "waiting for fonts to load..."; the state's other tests passed in the same run, 585 in all.
- 2026-12-25 — The cause, the measurements and the mend are in the decision. The probes were on the throwaway branches VNG-25-1 and VNG-25-3, under gate/, and are not in `main`.
