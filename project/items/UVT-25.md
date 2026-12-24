# UVT-25 — The page kit in `shared/`

## Intent

Name Graphics, RE in Schools and the lobbies each keep their own copy of
the same page: its frame, theme, base styles, notices and controls. The
owner's word of 2026-12-24 is that code another UoN video tool could use
starts in `shared/`. This item builds the kit there, each part proved at
AAA on a page only the gate opens; the tools take it up in VNG-16 and
UVT-26, and no tool changes here.

Four stages, each landing alone: 1, the ground; 2, the look, the frame
and the proof page; 3, the parts two tools have, the notice, the language
switcher, the machine-translation note and the keep-or-discard question;
4, the numbered step and form fields, from VNG-5 once it has closed.

## Acceptance criteria

- `shared/ui/` is in the root's page project and not in `shared/tsconfig.json`; the root's lint covers its TSX, jsx-a11y's strict set and React's hook rules among its rules.
- The import rule, `eslint.boundaries.js`, holds `shared/core/` to itself: no import from outside it, neither React nor Carbon; Vitest is allowed in its eight test files. Imports alone are judged; the browser features three of its files use are UVT-29's.
- A probe fails for each rule stage 1 adds, and passes when removed.
- Every part is on the proof page in every state it has, and passes the root's accessibility gate at AAA with reviewed snapshots; the switcher and the note in three languages.
- The proof page is built into a temporary folder and served by the gate's existing server, on no new port; a test proves the deploy never publishes it.
- No part names a brand, a tool or a setting; words, logo, address and the band's class arrive as arguments.
- The theme is Sass mixins, not loose rules: both tools' themes override Carbon's skip link at equal weight, so the order of the built CSS matters.
- Each file names the tool and commit it came from; Name Graphics works on its own copy until VNG-16, which starts from the difference since then.
- No tool's folder, package file or workflow changes; no new dependency.

## Now

Updated: 2026-12-24

Next step: stage 2, the theme and base styles as mixins, the frame, and the proof page the gate's server builds.

Open question: None.

## Context and sources

- [PLAN-23, the owner's yes to the shared base](../decisions.md)
- [The shared folder's own page](../../shared/README.md)
- [The import rule](../../eslint.boundaries.js)
- [Name Graphics' page](../../name-graphics/src/ui/App.tsx)
- [RE in Schools' page](../../re-schools/src/ui/App.tsx)

## Notes

- 2026-12-24 — Stage 1. The status line, the smallest part, comes first so the project, the lint and their probes read a real file; it joins the proof page with the language switcher that uses it, in stage 3. The kit takes the tools' escape rules too, the rules its parts were written under.
