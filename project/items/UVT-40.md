# UVT-40 — The page kit's text area and select, and a field that shows its help beside its problem

## Intent

RE in Schools has a text area, Name Graphics' problem report needs one,
and the Finisher's rebuild needs a select and fields that keep their help
in view while they say what is wrong.

## Acceptance criteria

- The part meets PLAN-25's rules for all seven: AAA, its own proof section with every state it has, words and settings as arguments, no brand or tool named.
- It writes only the files whose names begin `text-area`, `select` and `text-field`, in the five places PLAN-25 lists.
- Three parts, each a commit that can land alone, the text area first.
- The text area is tied to its help and its problem by `aria-describedby`, whichever shows, and takes text written in either direction.
- The select can be described by more than one line elsewhere on the page, and by its reason when locked, its words still at 7:1.
- `TextField` shows help and problem together only when a tool asks for it; its defaults, and so its present uses, styles and proof, do not change; every id that describes a field is kept, the caller's among them.
- States proved for each: empty, filled, with help, refused, and locked with a reason; for the field also help and problem together.
- Every control is at least 44 px high, with no English of Carbon's own.

## Now

Updated: 2026-12-24

Next step: None once landed; the tools take the parts up in items of their own.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md): PLAN-25, whose Rationale holds what binds all seven parts
- [The page kit](UVT-25.md): its criteria, and stage 5, the empty places
- [RE in Schools' page](../../re-schools/src/ui/App.tsx): its text area
- UVT-25's stage 4: the kit's `TextField`, which this item extends without changing a default, and the `fields` styles, which it leaves as they are

## Notes

- 2026-12-24 — Needed: the text area by all three tools, the select and the two-line field by the Finisher. **UVT-42's report waits on the text area.**
- 2026-12-24 — Trap: Carbon's `TextArea` sets `aria-describedby` after the caller's own, and to nothing when refused, so ids passed in are lost and the error is not a description. Write it on the element in a layout effect, or draw the browser's own.
- 2026-12-24 — Trap: Carbon's `Select` throws away the caller's `aria-describedby` even with no help, sets a `title` from the chosen option that goes stale on a change of language, and names itself "Select" unless told. The browser's own `select` avoids all three.
- 2026-12-24 — Trap: Carbon's fields show the error instead of the help, never both: keep the help in the part's own paragraph.
- 2026-12-24 — Trap: Carbon's one-line field and select are 40 px high by default; pass `lg`. Its text area takes no size. Do not use its character counter, which speaks English.
- 2026-12-24 — The two-line field has a proof section and a style sheet of its own, named `text-field`, apart from the section stage 4 drew.
- 2026-12-24 — Built: `text-area.tsx` and `select.tsx`, the browser's own controls in Carbon's classes and icons; `text-field.tsx` gains `keepsHelp` and `locked`. Its present uses were drawn by the old file and the new in 54 combinations of its settings: the same HTML each time.
- 2026-12-24 — For whoever takes one up: `locked` is the reason, and its presence locks the field. The words have the ids Carbon's fields give them, `<id>-helper-text` and `<id>-error-msg`; help that stays is `<id>-help`. `describedBy` takes one id or several with spaces between. A tool loads the sheet of its name after the theme, and `text-field` over `fields`. `rows` has no default.
- 2026-12-24 — For the Finisher: each of its selects has an option chosen from the start, so `unchosen` is for a page that must not choose for a person. Its line that is always there, such as what the ending does, is `describedBy`; a reason that locks is `locked`.
