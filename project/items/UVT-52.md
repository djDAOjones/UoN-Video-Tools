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

Next step: the run on GitHub, one on the owner's Mac, and Codex's read.

Open question: None.

## Context and sources

- [The run's configuration](../../tests/a11y/playwright.config.ts)
- [The page kit's declarations](../../tests/a11y/page-kit.mjs)
- [The proof of the scheme's look](../../scripts/page-kit-scheme.test.mjs)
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

  The tests are 80 to 86 % of it; nothing else is over 70 s.
