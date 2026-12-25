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

Updated: 2026-12-25

Next step: put the watcher back, extended, then look for the stop on GitHub's Linux at four tests at once.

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
