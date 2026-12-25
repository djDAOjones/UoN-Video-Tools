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

- A link drawn as more than one line is asked for the shorter of its lines' own outline, shared edges not counted, and the box it would have on one line, as it is without focus.
- Every other control is asked exactly what it was.
- The four copies of `tests/a11y/helpers.ts` are one file, and a test says so.
- Tests in the root's gate: a whole ring on a wrapped link passes; one missing, broken or faint on a line fails; controls of one box are asked today's number.
- Stage 2: the Tab walk counts the controls of an open modal dialog alone, and a native radio group as one stop. A test shows each real fault still fails: a control Tab cannot reach, inside the dialog or on a page with none; a group skipped whole; one of two groups skipped.
- No test deleted, skipped or loosened; nothing anyone sees in a tool changes.

## Now

Updated: 2026-12-25

Next step: None; closed. Codex's last read was a BLOCK, kept as wish UVT-50.5; the lead ruled on 2026-12-25 that the stage lands over it (UVT-50.A6).

Open question: None.

## Context and sources

- [The decision](../decisions.md): 2026-12-24, UVT-50
- The owner's answer for stage 2, questions chat, 2026-12-24, 21:50: may the Tab walk's two known faults "be corrected here as well?" "Yes, correct those too (Recommended)"
- The owner on links kept wrapped by a style of their own, 2026-12-25, 01:37: "Yes, match the standard" ([PLAN-44](../decisions.md))
- [The wishes stage 2 pays](../wish-list.md): PLAN-25.1, UVT-50.3, UVT-50.4 and the first part of UVT-11.1
- [The check](../../tests/a11y/helpers.ts)
- [The digest](../digests/wcag-2.2-aaa.md): 2.4.13
