# VNG-21 — The focus check measures a wrapped link as WCAG 2.2 does

## Intent

The parent's UVT-50 corrects what the accessibility pack's check of a
focus ring (2.4.13) asks of a link that wraps, on the owner's word of
2026-12-24. The four copies of that check are one file, so Name Graphics's
changes with it. Nothing anyone sees changes.

## Acceptance criteria

- `tests/a11y/helpers.ts` is the root's file, byte for byte; the root's test of the four copies drives it.
- No other file of the tool changes, and no test is deleted, skipped or loosened.

## Now

Updated: 2026-12-24

Next step: the parent's stage 2, once stage 1 is on main.

Open question: None.

## Context and sources

- [The parent's decision](../../../project/decisions.md): 2026-12-24, UVT-50
- [The parent's item, UVT-50](../../../project/items/UVT-50.md)
