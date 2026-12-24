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

Next step: the journey `progress-quiet-and-stop` made safe on a busy machine, then the setting.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md)
- [The run's configuration](../../tests/a11y/playwright.config.ts)
- [Its declarations](../../tests/a11y/project.mjs)
- [The accessibility method](../../docs/accessibility.md)

## Notes

- 2026-12-24 — Opened from the parent's wish UVT-24.1. The owner's words, as the parent's PLAN-24 records them, are for every tool; none is recorded for this item alone.
