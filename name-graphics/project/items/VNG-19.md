# VNG-19 — The accessibility tests' browser on a Mac leaves its lowest-priority work undone

## Intent

RE in Schools' accessibility tests stopped for seconds at times on the
owner's busy Mac. Two stops were caught, and in both a drawing thread
of the browser's, at macOS's lowest priority, most likely held a lock
the page's other drawing waited for (the parent's UVT-24). This tool's
tests run the same browser the same way, so they take the same mend.

## Acceptance criteria

- On a Mac the tests' Chromium starts with `--disable-best-effort-tasks`; elsewhere, and in Firefox and WebKit, nothing changes.
- The same tests pass with the same rows, outcomes and reasons as on the same tree without it; none deleted, skipped, retried or loosened.
- The reason stands beside the setting, and the record says what it could hide.

## Now

Updated: 2026-12-24

Next step: the setting, then the whole gate compared with a run without it.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md)
- [The run's configuration](../../tests/a11y/playwright.config.ts)
- [The cause, in the parent's item](../../../project/items/UVT-24.md)

## Notes

- 2026-12-24 — Opened on the sprint lead's instruction, as VNG-18 was, on the owner's words for every tool; none is recorded for this item alone.
