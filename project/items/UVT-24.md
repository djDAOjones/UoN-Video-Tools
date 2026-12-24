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

Updated: 2026-12-23

Next step: stage 1, four tests at once in RE in Schools, landed; CI's step times read from its deploy, set beside run 51261051238's, and the item closed.

Open question: None.

## Context and sources

- [PLAN-19, the owner's word](../decisions.md)
- [RE in Schools' run](../../re-schools/tests/a11y/playwright.config.ts)
- [Its declarations](../../re-schools/tests/a11y/project.mjs)
- [Its runner](../../re-schools/tools/a11y-run.mjs)
- [The root's newer runner](../../tools/a11y-run.mjs)

## Notes

- 2026-12-23 — Measured from CI run 51261051238 (`e61a585a`): the Finisher 55 s, Name Graphics 113 s, RE in Schools 799 s, the root 151 s. In RE in Schools the lint step before the tests takes 37 s, its runner an older copy that starts ESLint once a file where the root's (5.1.7) starts it once; the 305 tests take 12.4 minutes on one worker (`workers: 1`).
- 2026-12-23 — Stage 1. Four workers, `fullyParallel`, the count in the tool's own `playwright.config.ts`; the newer runner and sampler; the test recording linked to its name, never replaced; `A11Y_PORT`; a state no longer always loaded twice. Three green runs running on the owner's busy Mac, 201, 191 and 198 s against 590 to 828 s with one worker, row for row the same; one unexplained hang before the last change (decision, stage 1). Left for later: the other two runs (wish UVT-24.1) and the pack's own setting (UVT-24.2).
