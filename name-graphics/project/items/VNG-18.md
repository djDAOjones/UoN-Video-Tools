# VNG-18 — The accessibility run made faster: its tests four at once

## Intent

Every landing and every deploy pays for `npm run a11y`. VNG-6's page
took it from 259 s to 551 s, its 304 tests run one at a time, and VNG-7
and VNG-8 add states next. One heavy run on the owner's Mac may take ten
minutes at most. This item runs the tests four at once, as the parent's
UVT-24 did for RE in Schools.

## Acceptance criteria

- The same 304 tests run and pass; none deleted, skipped, retried or loosened, no time limit raised, no snapshot updated; the report credits the same rows with the same outcomes as one worker does.
- Three whole runs in a row are green at the setting chosen, each compared row by row with a one-worker run, and take well under half its time.
- The number of tests at once is set in one place, its reason beside it.
- The journey `progress-quiet-and-stop` does not depend on how soon the machine lets it look, and still shows all it showed.
- No new dependency; nothing under `tools/`; no other state or journey changed.

## Now

Updated: 2026-12-24

Next step: None; shipped 2026-12-24.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md)
- [The run's configuration](../../tests/a11y/playwright.config.ts)
- [Its declarations](../../tests/a11y/project.mjs)
- [The accessibility method](../../docs/accessibility.md)

## Notes

- 2026-12-24 — Opened from the parent's wish UVT-24.1. The owner's words, as the parent's PLAN-24 records them, are for every tool; none is recorded for this item alone.
- 2026-12-24 — The three runs, one after another on the owner's Mac with other work on it: 144, 142 and 142 s, 304 passed in each, against 551 s with one worker on the lander's run of 43b95e42. Compared by test and by row: the same 304 tests, each once, with the same rows, states and reasons, and the same 115 rows of the report with the same methods and counts. The slowest test is 16.4 s, as before, nearly all of it the slow pass's fixed waits. The one-minute load, under 30 at each start, was 31 to 40 at each end, and 45 once in between.
- 2026-12-24 — `progress-quiet-and-stop` had 600 ms between seeing 60% and the line's words at 75%. Its stand-in now goes no further than 60% until the page says the box is off, so the 75% it must keep quiet is always passed while it is watched. Tried by reading the line 1.5 s late on purpose: the old journey failed a right page, "75% done" already said, and the new one passed.
- 2026-12-24 — Codex (gpt-6.3-astra), read only: PASS: no shared mutable test state, and no new false pass or failure found. Its two findings on other checks' waits are wish VNG-18.1; its two smaller points, a comment on what the server answers put right, and the journey's description, older than this item, left.
- 2026-12-24 — Close. The owner's instructions still in force for this item: none is recorded.
