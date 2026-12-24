# UVT-50 — The focus check measures a wrapped link as WCAG 2.2 does

## Intent

The accessibility pack's check of a focus ring (2.4.13) asked a link that
wraps for the 2 px perimeter of the box round all its lines, the empty
space beside them with it. On GitHub's Linux, whose typeface is wider, it
failed a whole ring on the page kit's opening panel page (UVT-41) and held
up the work behind it. The owner's word is to correct the test. This item
holds the root's copy, RE in Schools' and the tests; VH-265 and VNG-21
hold the other two copies.

## Acceptance criteria

- A link drawn as more than one line is asked for the shorter of its lines' own outline, shared edges not counted, and the box it would have on one line.
- Every other control is asked exactly what it was.
- The four copies of `tests/a11y/helpers.ts` are one file, and a test says so.
- Tests in the root's gate: a whole ring on a wrapped link passes; one missing, broken or faint on a line fails; controls of one box are asked today's number.
- No test deleted, skipped or loosened; nothing anyone sees in a tool changes.

## Now

Updated: 2026-12-24

Next step: the tests, Codex's reading, and the run on GitHub.

Open question: None.

## Context and sources

- [The decision](../decisions.md): 2026-12-24, UVT-50
- [The check](../../tests/a11y/helpers.ts)
- [The digest](../digests/wcag-2.2-aaa.md): 2.4.13
