# UVT-25 — The page kit in `shared/`

## Intent

Name Graphics, RE in Schools and the lobbies each keep their own copy of
the same page: its frame, theme, base styles, notices and controls. The
owner's word of 2026-12-24 is that code another UoN video tool could use
starts in `shared/`. This item builds the kit there, each part proved at
AAA on a page only the gate opens; the tools take it up in VNG-16 and
UVT-26, and no tool changes here.

Five stages, each landing alone: 1, the ground; 2, the look, the frame
and the proof page; 3, the parts two tools have, the notice, the language
switcher, the machine-translation note and the keep-or-discard question;
4, the numbered step and form fields, from VNG-5 once it has closed; 5,
an empty place for each part the kit still lacks, so that UVT-38 to
UVT-44 (PLAN-25) can be built side by side.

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
- Stage 5 changes no default, style or proof the kit has: each mend is a rule for what it did not draw yet, proved in both schemes. Each of PLAN-25's eleven names has a style sheet, a proof section and declarations of its own, already joined, so its builder edits no file another does; a test fails where one is missing.

## Now

Updated: 2026-12-24

Next step: None; closed with stage 5. The parts are UVT-38 to UVT-44's.

Open question: None.

## Context and sources

- [PLAN-23, the owner's yes to the shared base](../decisions.md)
- [The shared folder's own page](../../shared/README.md)
- [The import rule](../../eslint.boundaries.js)
- [Name Graphics' page](../../name-graphics/src/ui/App.tsx)
- [RE in Schools' page](../../re-schools/src/ui/App.tsx)

## Notes

- 2026-12-24 — Stage 1. The status line, the smallest part, comes first so the project, the lint and their probes read a real file; it joins the proof page with the language switcher that uses it, in stage 3. The kit takes the tools' escape rules too, the rules its parts were written under.
- 2026-12-24 — Stage 2. `shared/styles/carbon-theme.scss` and `page.scss`, the theme and the page's own rules as mixins; `shared/ui/page-frame.tsx`; the proof page, `shared/gallery/`, bundled in memory by `scripts/build-gallery.mjs` and written by the gate's server into its own temporary folder at `page-kit/`. Its colours are a copy of Name Graphics' neutral ones, since `shared/` may not read a tool's folder, until UVT-28 brings the neutral pack; its bands' class is its own, so a part that named a tool's would lose its colours there. The gate declares it in `tests/a11y/page-kit.mjs`.
- 2026-12-24 — For VNG-16: Name Graphics' band has the id `brand-header`, which nothing of the page reads; the frame has none. Its `h1` rule now covers `h2`.
- 2026-12-24 — For UVT-26: RE in Schools' tokens name no clear space or inset for the logo, so the frame falls back to the space its own band has today, 1rem and 1.5rem.
- 2026-12-24 — Stage 3. `shared/ui/`'s `choice`, `language-switcher`, `notice`, `machine-note` and `question`, a style mixin for each in `page.scss`, and Carbon's buttons in the tool's roles as `buttons` in `carbon-theme.scss`; the proof page has five forms, in `tests/a11y/page-kit.mjs`. The note is in Chinese and Malay alone: a tool draws it only on a page a computer translated. The kit's words on the page are fixed copies, not the register's, so a translator's change cannot fail this gate.
- 2026-12-24 — For VNG-16: the kit colours a link by the interactive role. Name Graphics' stylesheet colours none, so the University's note, whose link its gate's neutral build never draws, takes the browser's own: in the dark scheme `#9e9eff`, 5.58:1 on its `#1c3145` panel, under 1.4.6's 7:1.
- 2026-12-24 — For UVT-26: the kit's question is `--dialog-width`, 40rem, where RE in Schools' is 48rem, its rail 4 px, not 3, and its words are spaced as paragraphs. A notice is a plain region with a rail, as Name Graphics' and the Finisher's, not Carbon's `InlineNotification`, which RE in Schools draws: no icon, no close button and no live region of its own (UVT-25.A5). The question takes focus to its safe answer itself; the page still puts it back, and passes in the whole of why it is asked, whether the video was saved among it, which RE in Schools' chose for itself.
- 2026-12-24 — Stage 4. `shared/ui/`'s `step`, `text-field` and `field-group`, and `choice` with its help, from Name Graphics' form at 62ee1d10 and its two later style changes at 81c7b00b; the mixins `step`, `fields` and `visually-hidden` in `page.scss`. A control scrolled into view now stops with its outline inside the window: at the window's edge it was cut off, under 2.4.13's size. The list of problems, `problem-summary.tsx`, stays with Name Graphics until VNG-6 closes. From the map of the kit's use: the page styles take the tokens' own focus width where no Carbon theme sets one, as on the lobbies, and a group of fields may have no help, as RE in Schools' logos have none.
- 2026-12-24 — For VNG-16: at d8734030 the landed form's parts are the kit's but for the kit's mends. The one that matters there: a refused field whose words run right to left, as a Hebrew or Arabic name does, has Carbon's mark over its first letters; the kit's `fields` keeps them clear.
- 2026-12-24 — Stage 5. The mends, in `carbon-theme.scss` and `page.scss`: a locked control's words at 7:1, and a locked button with the layer's fill or none and a dashed edge, as the Finisher's; the secondary button, Carbon's filled one in the role the primary takes when hovered, and the danger button in the tokens' danger roles; a notice and a question on a step, on the layer above it; a heading and a list in a notice; and `chinese-passage`, a mixin only a page that includes it takes.
- 2026-12-24 — For whoever builds a part. It writes the part and its test in `shared/ui/`, and fills the file of its name in `shared/styles/parts/`, `shared/gallery/parts/` and `tests/a11y/page-kit/`; `gallery.tsx`, `gallery.scss` and `page-kit.mjs` already join them. The sheet loads the Carbon component it needs itself, by `@use`, and a tool takes both by loading the sheet after the theme. A Carbon colour the theme does not map is set there too, on the part's own class. The section is alone at `?part=<name>`, with no band or skip link; it is given the rest of the address as `query` (`PartProps`), by which it draws one state or another. The declarations are a function of `kit`, in `page-kit.mjs`: `path(name, '&more')`, `setup(scheme, then)`, `toTop` for a page whose part takes focus as it opens, and the readings. `mends` is the worked example. Its page's address is already in the sampling, whose cap of 280 renders is 40 states.
