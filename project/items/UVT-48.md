# UVT-48 — The page kit at 320 px with the text at twice its size

## Intent

Three small faults of the page kit's, seen as RE in Schools took it up: a person who reads with large text in a narrow window met buttons drawn past their box and a page that scrolls sideways, and a focus outline ran into the name above it. They are the kit's, so they are mended there once, before a second tool takes it up. Promoted from wish UVT-26.3.

## Acceptance criteria

- At 320 px with the text at twice its size, a question on a step keeps both its answers inside its box, and each answer's words inside its button.
- There, the hidden status line, with words in it, makes the page no wider than its window (WCAG 1.4.10).
- The focus outline of what follows the name of a group of fields (`FieldGroup`) is drawn clear of the name (2.4.13).
- Each of the three has a check on the kit's proof page that fails before its mend and passes after it.
- RE in Schools' own rule for the room under a group's name is deleted from `app.css`, and its groups are drawn as before.
- At the usual text size a question is drawn as before, at 320 px and wider.
- No test deleted, skipped or weakened; no new dependency.

## Now

Updated: 2026-12-24

Next step: None; closed.

Open question: None.

## Context and sources

- [This item's decision](../decisions.md)
- [Where the three were seen, UVT-26's stage 5](UVT-26.md)
- [The page kit's styles](../../shared/styles/page.scss)
- [The checks](../../tests/a11y/page-kit/mends.mjs)

## Notes

- 2026-12-24 — Opened from wish UVT-26.3. The owner's yes of 15:06 ("Yes to both", PLAN-32) was asked about the question's buttons alone.
- 2026-12-24 — **Assumption:** UVT-48.A1 — the status line's and the group name's faults are mended with the buttons', on the lead's word under the go-wide allowance — undo: revert those two mends and restore their part of wish UVT-26.3.
- 2026-12-24 — The check on the group's name was faulty as first committed (7a488b89): focus given by a script after a press of the mouse shows no outline, so it failed with the mend as without. It now presses Tab: without the mend the outline, 5 px outside the button, meets a gap of 0 px and the check fails; with it the gap is 8 px and it passes.
- 2026-12-24 — The third criterion said "a group's name" until the second model's review showed that a choice's name has the same fault. Wish UVT-26.3 was about the group of fields alone, the one RE in Schools gave room itself; the choice's is wish UVT-48.2.
