# UVT-43 — The page kit's file picker

## Intent

RE in Schools draws Carbon's drop zone, which can lose a dropped file
without a word; the Finisher's own says why. The kit gains the
Finisher's, for both.

## Acceptance criteria

- The part meets PLAN-25's rules for all seven: AAA, its own proof section with every state it has, words and settings as arguments, no brand or tool named.
- It writes only the files whose names begin `file-picker`, in the five places PLAN-25 lists.
- The browser's own file input is the control, reached by keyboard, with `autocomplete` off; a drop is handed to it and read by the same code as a chosen file.
- Every refused drop says why, announced, in words beside the input and tied to it by `aria-describedby`: too many, the wrong kind, nothing readable, or the page busy. The tool gives the reasons and says what it is busy with, read at the moment of the drop.
- A refusal for being busy goes when its cause ends; one for the drop itself stays until the next drag or choice; either is said again after a change of language.
- A file dropped anywhere else on the page does not replace the page.
- While a file is held over it the zone changes its line, its outline and its words, never colour alone.
- States proved: waiting, a file held over it, each refusal, a file chosen, and locked with its reason; dropping proved with a real pointer.
- The general routines and their tests arrive from the Finisher's file whole; what names a video stays there.

## Now

Updated: 2026-12-24

Next step: None. The Finisher takes the picker up in its own ledger, and RE in Schools in UVT-26.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md): PLAN-25, whose Rationale holds what binds all seven parts
- [The page kit](UVT-25.md): its criteria, and stage 5, the empty places
- [The Finisher's drop zone](../../finisher/src/ui/drop-zone.ts) and its test beside it
- [RE in Schools' page](../../re-schools/src/ui/App.tsx): Carbon's drop container, which this replaces
- [What the gate declares](../a11y/coverage.json): `pointer-gestures`, absent today

## Notes

- 2026-12-24 — Needed by the Finisher, whose second wave it starts, and RE in Schools.
- 2026-12-24 — Trap: Carbon's `FileUploaderDropContainer` can drop a file for its extension with no word said, takes only the first of several, skips folders, marks a wrong kind and refuses nothing, and swallows a drop in silence when locked. Extra properties go to its button, so its input cannot be given `autocomplete` or a description.
- 2026-12-24 — Trap: `dragleave` fires for every child the pointer crosses; the Finisher counts, and does not flag.
- 2026-12-24 — Whichever of this item and UVT-44 lands first brings dragging into the kit. It hands the lander the line in `project/a11y/coverage.json` that turns `pointer-gestures` from absent to present and the rows for 2.5.1 and 2.5.7, which then apply, and it brings the pointer journeys that prove them. The second brings its own journeys.
- 2026-12-24 — For whoever takes it up: include `shared/styles/parts/file-picker.scss`'s `styles` after the kit's own. Give `chosen` the file the page has: the control is put back to it after each drawing, so a tool that learns only later whether it takes a file gives it at once and takes it back. `busy` is asked at the drop, and a change of it must draw the picker again, or a refusal outlives its cause.
- 2026-12-24 — The Finisher's own page can take up `installDropZone` before its rebuild: it draws nothing, and tells its caller when a file is held and why a drop was refused. Its chooser stays the filled button after a file that could not be read, with no result standing (VH-150): give `leads`.
- 2026-12-24 — RE in Schools' question "Keep the video you made?" is asked after a file is offered: with `chosen` the recording in use, the control goes on naming that one until the answer.
- 2026-12-24 — A page with no picker drawn does not keep a dropped file from replacing it: the guard comes and goes with the picker.
