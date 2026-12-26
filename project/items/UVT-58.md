# UVT-58 — An RE in Schools browser test stopped for no reason on GitHub's Linux and turned main's deploy red

## Intent

The accessibility test "keyboard function: untick-a-logo-by-space" stopped for its whole minute in deploy run 51852151454, on code that had passed on GitHub and on the owner's Mac, so the preview was not published. UVT-24 met stops of this kind on a Mac, closed its search on a likely cause, and says that a test that stops for no reason again is a new search, with the watcher put back first. The owner's standing word: "A test that passes or fails by chance is fixed at its cause the day it is seen."

## Acceptance criteria

- The watcher UVT-24 took out is back, and looks past a state's setup, through a keyboard function's steps and its check, on Linux as on a Mac; it only looks: no limit, wait, assertion or error is changed, and no key waits for it.
- The stop is looked for on GitHub's Linux at four tests at once, and the record says how many runs stopped of how many.
- A mend is released as the cause's only with proof of the cause, failing before it and passing after; without that the watcher alone is released, and this item stays open and says what was ruled out.
- The function still proves the logo unticked by Space at both paces, and the ending's description still shown, naming Birmingham and not Aston.
- No test deleted, skipped, retried or weakened, no limit raised, no new dependency; the same 305 tests and rows.

## Now

Updated: 2026-12-26

Next step: when a run next stops, read its `stuck/` lines, on GitHub at the end of the job's log and on a Mac in the run's folder; then prove the cause on what the page's threads were waiting in, and mend it there.

Open question: what the page was waiting for when it stopped answering.

## Context and sources

- [UVT-24, the earlier search](UVT-24.md)
- [UVT-49, a chance failure mended at its cause](UVT-49.md)
- [The root's decisions](../decisions.md)
- [RE in Schools' states and keyboard functions](../../re-schools/tests/a11y/project.mjs)
- [Its run's configuration](../../re-schools/tests/a11y/playwright.config.ts)

## Notes

- 2026-12-25 — The failure, run 51852151454, first attempt, on `df32b051`: `locator.isChecked` on `#ending-aston` had no answer until the test's 60 s ran out, in the pass with no delay between keys. Focus and Space had both returned. The other fourteen keyboard functions passed in 1.6 to 6.8 s each, 304 tests in all, four at once. The same tree had passed in run 51848012557.
- 2026-12-25 — How it reads, not yet shown: a key gone astray would leave the logo ticked and fail at once, and every logo's box is drawn whatever is chosen, so the box was there and the page did not answer. The switch UVT-24 left, `--disable-best-effort-tasks`, is set on a Mac alone.
- 2026-12-25 — The watcher as UVT-24 left it would have missed this stop. Playwright 1.56 tells a reporter nothing of a call that only reads, `isChecked` among them (`node_modules/playwright/lib/worker/testInfo.js`, a step with a `group`): seen on forced stops, run 51859631854, where two of three stops were not told. So a test with no step open and nothing heard for 2.5 s is now taken to be in such a call.
- 2026-12-25 — What it keeps now, in `re-schools/tests/a11y/`: `stuck.mjs`, the reporter, times each step, says what the test did before and what finished beside it, and leaves a file for the test's worker once a step has been open 2.5 s; only then does `looks.mjs` ask the page whether it answers, draws and has its worker, and it tells the page's last requests, keys with the control each reached, errors and navigations, and the requests not answered. Past 4 s the browser's processes are read: on a Mac by `sample`, as before; on Linux each thread's state, processor time and, for one that waits, the calls it waits in, by name (`stacks.mjs`), read from `/proc` without pausing it. A thread that is running cannot be read so. GitHub keeps only a run's log, so there it is printed as the run ends, passed or not, the last 120,000 characters of each file.
- 2026-12-25 — Proved on forced stops on GitHub, runs 51860801311 and 51861711347: a page kept busy, a page whose main thread waited for a request never answered (named by its calls), and a wait on a page that was well were each told apart. Not proved: a stop of the kind looked for, since none came.
- 2026-12-25 — Looked for on GitHub's Linux, four tests at once, and not met. The function's page loaded and the logo unticked 11,045 times, none stopped: 8,504 in runs 51855720077, 51855722219, 51857548808, 51857550985 (684 of them, 40 presses to each), 51857553126 (other work on the runner), 51859552568, 51859555407 and 51859557282, and 2,541 with other work on the runner in 51861560483. Beside them every other keyboard function about 160 times, every state about 100 times, and the whole suite six times (51855737666, 51861559956, 51861560212), 305 passed in each. In the first five of those runs the browser was new every few tests, since Playwright gives each `repeatEach` its own worker; in the rest it lived on, as the gate's does.
- 2026-12-25 — What that rules out: that the press, the drawing after it, a loaded runner or an old browser brings the stop on by itself at any rate these runs would show. What it does not: a rare stop of any page, not this function's own, which about fifty green runs of the gate that day beside the one red one would fit as well. One sign, no proof: the test ended about 65 s after it began, 5 s past its limit, as a forced stop of the page's main thread does. Playwright allows a failed test's page those 5 s to answer for a snapshot (`node_modules/playwright/lib/index.js`), so they fit a page that did not answer, whatever the cause. So whether a person can meet it is not known.
- 2026-12-26 — A gap in the watcher, found by Codex in its read across the lanes: a test's one sample is counted as spent before the watcher knows whether it can read anything. A worker's process number is written only once its first page is there, so a first navigation open over 4 s in a new worker can spend the sample on nothing, and a stop later in that test is then told of, and its page asked, but the threads of its browser are not read (UVT-58.4).
- 2026-12-26 — A mend was built and is parked, not released: a try counted only when something was read, a stop tried again while its worker's process was known, and a sample for each stop in place of one for each test. Its 54 tests pass and 33 of them fail on this watcher (run 51891118694), and in a real browser on GitHub's Linux earlier states of it read a stop forced after a slow first navigation (runs 51885269386 and 51887723604). But each of Codex's eight reads named faults not named before, and the eighth found it worse than this watcher in six ways: one freeze under two steps can spend two samples; one test's two slow navigations can take two of a Mac's three, so that of two other tests that then stop the second is not read; a retry can hold the one place past another worker's wait of 5 s; a stack that could be read is passed over where the thread's first reading fails; calls read a second later can push the main thread's out of GitHub's log; and it runs `ps` more often and waits, as a run ends, for a reading in hand.
- 2026-12-26 — It is kept on the branch `lane/UVT-58-2` at `2f6e30ee`, on the owner's Mac alone, not pushed. The wishes UVT-58.1 to UVT-58.3 are that branch's own; the first two are UVT-58.5 and UVT-58.6 here. The watcher as it landed stays, with the three gaps those wishes and UVT-58.4 name, and this item stays open.
