# VNG-26 — The accessibility helper sees a held stop and every radio option's focus

## Intent

The parent's UVT-54 mends two faults Codex found in the accessibility
pack's Tab walk: a page whose one stop holds Tab passed, and a radio
option only the arrows reach was never looked at for its focus. The four
copies of the helper are one file, so Name Graphics' changes with it.
Nothing anyone sees changes.

## Acceptance criteria

- `tests/a11y/helpers.ts` is the root's file, byte for byte; the root's test of the four copies drives it.
- No other file of the tool changes but its record, and no test is deleted, skipped or loosened.

## Now

Updated: 2026-12-25

Next step: None; closed.

Open question: None.

## Context and sources

- [The parent's decision](../../../project/decisions.md): 2026-12-25, UVT-54
- [The parent's item, UVT-54](../../../project/items/UVT-54.md)
