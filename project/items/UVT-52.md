# UVT-52 — The root's check on GitHub, well inside its cap

## Intent

Every landing waits for the root's job on GitHub, which is stopped at 20
minutes. With UVT-41's states in, its check took 18 m 12 s of them and
the job was cancelled at the cap twice, its tests passed. A landing can
now fail by the clock alone. This item brings the job well inside it.

## Acceptance criteria

- The root's job on GitHub takes well under its 20-minute cap, before and after from GitHub's own step times.
- The same tests run and pass, none deleted, skipped, retried or loosened, no limit raised, no snapshot updated; the report credits the same rows with the same outcomes as one worker does.
- What the tests share is looked for first; a clock that running side by side could run out is mended at its cause, with a proof that fails before.
- The number of tests at once is set in one place, its reason beside it.
- No new dependency; nothing in the root's package files, `.github/workflows/`, `tests/a11y/helpers.ts` or the dialog's files.

## Now

Updated: 2026-12-25

Next step: None; shipped 2026-12-25.

Open question: None.

## Context and sources

- [The run's configuration](../../tests/a11y/playwright.config.ts)
- [The page kit's declarations](../../tests/a11y/page-kit.mjs)
- [The proof of the two waits](../../scripts/page-kit-setup.test.mjs)
- [RE in Schools' item](UVT-24.md)

## Notes

- 2026-12-25 — Opened from wish UVT-24.1, retired by it. Where the root job's time went, in seconds, from the logs of three `Gate a branch` runs, each with one worker; the runners differ by about a quarter.

  | Step | 51708412109, 573 tests | 51715873867, 695 tests | 51716571603, 695 tests |
  | --- | --- | --- | --- |
  | Checkout, Node, `npm ci`, the browsers | 99 | 98 | 63 |
  | The two workflow tests | 5 | 5 | 3 |
  | Commit IDs, ESLint, types, JSDoc | 27 | 27 | 16 |
  | Vitest over `shared/` | 14 | 14 | 8 |
  | `node --test scripts/` | 48 | 47 | 30 |
  | The translations' check | 1 | 1 | 0 |
  | The accessibility run's lint, its server's build | 16 | 16 | 10 |
  | **The accessibility tests** | **842** | **975** | **794** |
  | All, to the ledger's check | 1,052 | 1,182 | 925 |

  The tests are 80 to 86 % of it; no other single step is over 70 s. Sums differ by a second or so, from rounding.
- 2026-12-25 — What the tests share, looked for first by reading, then by Codex. Each test has its own page and context, each worker its own browser; two headless Chromiums on the owner's Mac were shown to keep separate clipboards. The files a test drags are written once for each worker, in a folder of its own. The server is one, and only reads a build made before the first test. No port, snapshot or run file is written by two.
- 2026-12-25 — Two clocks of the page kit's that a busy machine could run out over a right page: the colour scheme's, 5 s, in every state's setup, and the opened panel's, 2 s, in the two open states'. Only the first is mended; the panel's is main's, untouched (below). In each state's setup the page is now let answer first, within the test's own time, which is not raised; from its answer the heading has its 5 s, as before, and the scheme, which shared them, is one look. `scripts/page-kit-setup.test.mjs` holds the page for 6 s: before, it failed with "page.waitForFunction: Timeout 5000ms exceeded"; after, it passes, and a page in the wrong scheme and one drawn in the other still fail.
- 2026-12-25 — The Mac's switch, `--disable-best-effort-tasks`, comes with the four workers, for the cause UVT-24 found likely; it is for a Mac alone, so GitHub's browser is unchanged.
- 2026-12-25 — Once on the owner's Mac through the queue, before the panel's mend: 695 passed in 3.6 minutes, 3 m 50 s in all; the one-minute load 6.7 at the start and 10.9 at its highest. The same 695 tests, with the same outcomes and the same rows of the report, as the one-worker run 51715873867.
- 2026-12-25 — After, on GitHub: run 51724656218, of 5ccc4d33. The root's job 451 s, where the three before took 925 to 1,182; its accessibility tests 277 s, where the same 695 took 794 and 975; its check, `npm run check:root`, 5 m 58 s, where run 51711825621 took 18 m 12 s. The same 695 tests and 115 rows of the report, no outcome or row different from the one-worker run 51715873867. The slowest test is 22.8 s of its 60, where it was 19.9 with one worker. The first try, run 51720361446, stopped at the JSDoc ratchet over one browser name in the new test, before any browser test ran.
- 2026-12-25 — Codex (gpt-6.3-astra), read only, twice: PASS on 584ae5ce and on 5ccc4d33. Its points are mended, or wishes UVT-52.1 to UVT-52.4.
- 2026-12-25 — Mended before landing. Codex, reading `land-UVT-52-1` (7e0af992), blocked it: the heading's 5 s had gone with the scheme's, so a page that answered but showed its heading after 6 s passed where main fails it. A test of that page failed there with "Missing expected rejection"; now the setup lets a busy page answer, with no clock, then gives the heading its 5 s, and the page fails with "Timeout 5000ms exceeded", the held page still passing. What passes now and failed on main is a page that does not answer at all for that long, which a busy machine and a slow page do alike, and one that answers slowly and then shows its heading late by no more than its answer took.
- 2026-12-25 — The mend proved with main 887b4f39 merged in, UVT-42's seven states and 106 tests among it: at a97165c8, 801 tests and the same 115 rows, the 695 of run 51725761167 all there with their outcomes unchanged. On GitHub, run 51730793931: all five jobs green, the root's 8 m 11 s. On the owner's Mac through the queue: 801 passed in 4.0 minutes, the load 5.8 at the start and 7.1 at the end. `scripts/page-kit-setup.test.mjs` had ten tests then; the message of 10d95aa0 says eleven, wrongly. Codex (gpt-6.3-astra), read only, three rounds: BLOCK on 0a786fb2 and on 3d700b78, both the panel's one look; PASS on a97165c8.
- 2026-12-25 — The panel's clock put back as main has it, `tests/a11y/page-kit/disclosure.mjs` main's bytes. This branch had tried two others: one look with no clock, which passed a panel taken off the page and put back, open, 3 s or six frames later; then main's 2 s begun once the page had heard its address change, which Codex, reading `land-UVT-52-2` (4710f618), blocked: a page whose own handler takes 6 s passed, where main fails it, and loosening a check is the owner's alone. The test that asked for that, a page held in its `hashchange` listener, now asks that it fail, as on main; the other three panel tests pass against main's file and stay, ten tests in all. A busy machine could still run the 2 s out over a right page; that is wish UVT-52.5. With four at once it did not: at 7172093e, 801 passed on the owner's Mac in 4.0 minutes, the load 3.5 at the start and 6.0 at the end, and in the root's job on GitHub, run 51733489161, 7 m 40 s; the same tests and 115 rows as at a97165c8. Codex (gpt-6.3-astra), read only: PASS on 7172093e; the test that the slow page fails is its wish.
- 2026-12-25 — Close. The owner's instructions still in force for this item: none is recorded.
