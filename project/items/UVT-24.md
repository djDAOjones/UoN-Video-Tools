# UVT-24 — The gate made faster: RE in Schools' accessibility tests run side by side

## Intent

Every landing and every deploy pays for the whole gate. On CI it takes
about 19 minutes, 13 of them RE in Schools' own check, and 12.4 of those
its 305 browser tests, run one at a time. The owner's word of 2026-12-23:
"If it takes more than about 15 minutes, making it faster is the first
lane ... with no test deleted or skipped. It is paid on every landing."

## Acceptance criteria

- The gate's four parts together take under 15 minutes on CI, and RE in Schools' check well under half of its 799 s of run 51261051238; before and after are recorded from CI's own step times.
- The same tests run and pass, 305 or more in RE in Schools; none deleted, skipped, retried or weakened, no snapshot updated to pass, and the report credits the same rows with the same outcomes as one worker does.
- The faster run is not flaky: three runs in a row green at the setting chosen, on a machine with other work on it; a test that fails by chance is mended at its cause.
- The number of tests at once suits a small CI runner and a busy Mac: set in one place, its reason beside it.
- No new dependency; nothing in `shared/`, the root's package files or `.github/workflows/`.

## Now

Updated: 2026-12-24

Next step: the owner's answer; then the close, as `verbs/close.md` says, on the times in the last note.

Open question: Owner: may UVT-24 close with the first run's one hang unexplained? Recommended: yes, a wish line keeping the watch, and the cause sought if it comes back. The criterion asks for a test that fails by chance to be mended at its cause; the cause was looked for and not found, and the reload it hung in is now rarely made. The other answer: it stays open until the cause is found.

## Context and sources

- [PLAN-19, the owner's word](../decisions.md)
- [RE in Schools' run](../../re-schools/tests/a11y/playwright.config.ts)
- [Its declarations](../../re-schools/tests/a11y/project.mjs)
- [Its runner](../../re-schools/tools/a11y-run.mjs)
- [The root's newer runner](../../tools/a11y-run.mjs)

## Notes

- 2026-12-23 — Measured from CI run 51261051238 (`e61a585a`): the Finisher 55 s, Name Graphics 113 s, RE in Schools 799 s, the root 151 s. In RE in Schools the lint step before the tests takes 37 s, its runner an older copy that starts ESLint once a file where the root's (5.1.7) starts it once; the 305 tests take 12.4 minutes on one worker (`workers: 1`).
- 2026-12-23 — Stage 1. Four workers, `fullyParallel`, the count in the tool's own `playwright.config.ts`; the newer runner and sampler; the test recording linked to its name, never replaced; `A11Y_PORT`; a state no longer always loaded twice. Three green runs running on the owner's busy Mac, 201, 191 and 198 s against 590 to 828 s with one worker, row for row the same; one unexplained hang before the last change (decision, stage 1). Left for later: the other two runs (wish UVT-24.1) and the pack's own setting (UVT-24.2).
- 2026-12-24 — CI's own step times, run 51470546178 (`5ff2f35a`): the Finisher 61 s, Name Graphics 119 s, RE in Schools 351 s, the root 159 s, 690 s in all; RE in Schools' 305 tests passed in 5.3 minutes on four workers. Before: 55, 113, 799 and 151 s, 1,118 s in all, in run 51261051238, and 77, 136, 956 and 181 s, 1,350 s, in run 51463044446, the last before it, so runners differ by about a fifth. The later run holds other items' work too, Name Graphics' among it; the RE in Schools step is this item's. Met: the four parts 11.5 minutes, under 15, and RE in Schools 44 % of its 799 s; the same tests and rows, none deleted, skipped, retried or weakened; three green runs running on a busy Mac; the count in one place with its reason; no dependency, nothing in `shared/`, the root's package files or `.github/workflows/`. Not met as written: the first four-worker run's one timeout, in "reduced motion: empty-light", has no cause found, so it is not "mended at its cause" (decision, stage 1). Codex's close check held the close on it, and the owner decides.
