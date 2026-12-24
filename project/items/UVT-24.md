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

Next step: the cause of the unexplained stops in RE in Schools' browser tests, looked for in a page caught at one; then the close.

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
- 2026-12-24 — CI's own step times, run 51470546178 (`5ff2f35a`): the Finisher 61 s, Name Graphics 119 s, RE in Schools 351 s, the root 159 s, 690 s in all; RE in Schools' 305 tests passed in 5.3 minutes on four workers. Before: 55, 113, 799 and 151 s, 1,118 s in all, in run 51261051238, and 77, 136, 956 and 181 s, 1,350 s, in run 51463044446, the last before it, so runners differ by about a fifth. The later run holds other items' work too, Name Graphics' among it; the RE in Schools step is this item's. Met: the four parts 11.5 minutes, under 15, and RE in Schools 44 % of its 799 s; the same tests and rows, none deleted, skipped, retried or weakened; three green runs running on a busy Mac; the count in one place with its reason; no dependency, nothing in `shared/`, the root's package files or `.github/workflows/`. Not met as written: the first four-worker run's one timeout, in "reduced motion: empty-light", has no cause found, so it is not "mended at its cause" (decision, stage 1). Codex's close check held the close on it, and the owner decides.
- 2026-12-24 — The root's accessibility run reads `A11Y_PORT` too, 4180 where it is unset (`tests/a11y/project.mjs`), after another chat's test server held Name Graphics' port and failed a landing's gate by chance. The root's runner already handed the variable on. Any free port a browser allows; 4190 is one it refuses. Name Graphics' own port is its ledger's. Wish UVT-16.2 stays: the pack's runner would choose a free port by itself.
- 2026-12-24 — The owner's words on closing with the one hang unexplained, typed to the sprint's lead: "yes to all, but note to review each later in the project" (PLAN-23). Not acted on: he was told the hang had not come back, and three more tests then proved to have stopped unexplained, so the item stays open (decision of that date). Two causes, told apart by each run's `playwright.json` and the Mac's power log. (1) The Mac slept from 00:41:50 to 00:48:20, its battery at 1 %: four RE in Schools tests and one of the root's, at one worker, ran out of time across it. Mains power mends that, nothing in the tests. (2) Four failures without a known cause, perhaps not one cause: "reduced motion: empty-light" at 23:14 on 2026-12-23, the test's 60 s run out in a reload; "contrast: read-dark" at 00:50, its 60 s run out in `page.evaluate`, the tests beside it at 2.3 to 6 times a quiet run's time, so perhaps only slow; "orientation: empty-dark" at 01:06, no answer in 5 s and no page snapshot after it; "forced colours: cancelled-dark" at 01:07, the page answering, at 0 %, but the stand-in worker's 42 % not come in 10 s. During the last two the other workers finished 10 and 13 tests, nearly all at 1.0 to 1.8 times a quiet run's time, so the whole machine had not stopped; whether those two pages were stuck or only starved for a while, and so whether longer limits would have passed them, is not known. All four came in RE in Schools' runs at four workers on a very busy Mac; seven other runs at four workers that night, and CI's, had none. The limits are in this tool's own `project.mjs`, not the pack's shared helpers, the 60 s in its `playwright.config.ts`; both stay as they are until the cause is known.
- 2026-12-24 — The next stop is caught as it happens. RE in Schools' browser tests gain a reporter of their own, `re-schools/tests/a11y/stuck.mjs`, which notes a step open over 4 s, what finished beside it and, on a Mac, a sample of the run's browser processes; and while a state's steps take over 3 s, `project.mjs` notes whether the page answers, draws, holds a lock, reads its storage and has a worker. Both write to the run's `stuck/` folder and only look: no test waits for them, and no limit, assertion or error is changed. Both go once the cause is found. Looked for first: 72 of the affected tests, then 36 runs of "forced colours" in the states that start a worker, all at four workers and a load average of 120 to 210, had no step over 4 s, so a high load alone did not bring it on there. The kernel ended idle programs to free memory in numbers at 23:14, the first stop, but also during runs that passed, and not at the other three. Neither is ruled out as part of a cause. **Assumption:** UVT-24.A3 — the pack's copied configuration names this reporter — undo: take the name out and delete the file.
