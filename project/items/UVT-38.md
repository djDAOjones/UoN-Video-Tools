# UVT-38 — The page kit's checkbox

## Intent

RE in Schools and Name Graphics each restyle Carbon's checkbox, and the
Finisher's rebuild needs one. The kit gains one checkbox, so the three
stop keeping their own.

## Acceptance criteria

- The part meets PLAN-25's rules for all seven: AAA, its own proof section with every state it has, words and settings as arguments, no brand or tool named.
- It writes only the files whose names begin `checkbox`, in the five places PLAN-25 lists. The radios are the one exception: see Notes.
- The system's own box is drawn, in the interactive colour, on a target of at least 44 px, with the page's 3 px focus outline on the box itself; ticked and unticked differ with colours forced.
- The label ticks it too, and wraps beside the box at 320 px.
- Help or a reason sits on a line of its own beneath and is tied to the input by `aria-describedby`.
- States proved: unticked, ticked, with help, and locked with its reason, its words still at 7:1.
- The radios are buttons, the owner's choice of 2026-12-24: the Notes' "Buttons" way.

## Now

Updated: 2026-12-24

Next step: None; closed once its one commit has landed.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md): PLAN-25, whose Rationale holds what binds all seven parts
- [The page kit](UVT-25.md): its criteria, and stage 5, the empty places
- [RE in Schools' styles](../../re-schools/src/styles/app.css): the rules under `.step .cds--checkbox`, the fuller of the two copies
- Wish UVT-11.1: why the gate fails the browser's own radios

## Notes

- 2026-12-24 — Needed by the Finisher, RE in Schools and Name Graphics; it frees the last take-up stage of the latter two, with UVT-39 (and UVT-40 for RE in Schools).
- 2026-12-24 — Trap: Carbon hides the input in a clipped 1 px box and paints a 16 px box on the label with a 2 px ring, so the kit's focus rule lands on nothing a person sees and the gate measures a 1 px target.
- 2026-12-24 — Trap: Carbon's own `helperText` is not linked to the input. Write the words in the part's own paragraph and pass its id.
- 2026-12-24 — Trap: Carbon's colour for disabled words is translucent and far under 7:1; UVT-25's stage 5 maps it. `readOnly` keeps the colour but does not look locked.
- 2026-12-24 — The radios. Two things wait on one answer: a choice with a line under each option, and a choice with a locked state and a colour swatch. **Buttons:** this item also takes the kit's `choice.tsx` and its test, and gives `Choice` those three, each only when asked for, its present uses unchanged. **The browser's own radios:** this item adds a part named `radio-list`, which cannot land until pm-skills mends its Tab walk. Either way it then joins its own new section, the one later edit to `shared/gallery/gallery.tsx`, `shared/gallery/gallery.scss` and `tests/a11y/page-kit.mjs` that any of the seven makes.
- 2026-12-24 — The owner chose "Buttons" (decisions), so the note above reads its first way.
- 2026-12-24 — Built. For a tool that takes the box: `<Checkbox id label isTicked onTick>`, with `help`, `isLocked` and `describedBy` where it needs them; load `shared/styles/parts/checkbox.scss` after the theme and include its `styles`; its help's look is `fields` in `page.scss`. For the choices: `detail`, `swatch` and `isLocked`, with `shared/styles/parts/choice.scss` included after `page.scss`'s `choice`. A lock reaches the controls among a choice's `children`, but no link.
