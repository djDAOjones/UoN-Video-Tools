# UVT-37 — The root's part of the Finisher's switch to the shared language code

## Intent

`scripts/shared-language.test.mjs` reads five of the Finisher's files by
path and holds them equal to `shared/core/language/`. The Finisher is
about to delete those copies (VH-261), which would leave the test
reading files that are gone. This item retires the test first, keeps
the one thing it held that will still matter, and then says in the
shared readme that the switch is made.

## Acceptance criteria

- Stage 1: `scripts/shared-language.test.mjs` retired: with one copy there is nothing left to compare. The Notes say, test by test, what holds each thing now.
- Stage 1: `shared/core/language/preference.test.ts` fails if either remembered-language routine gives its key a default, which would carry the University's key into Name Graphics' neutral build.
- Stage 1: a new test reads the Finisher's real sheet as `scripts/translations.mjs` does, and fails where it cannot be read or gives other rows than the English table's messages.
- Stage 1 and VH-261's two stages land in one push, since nothing compares the two copies between them.
- Stage 2, after VH-261: `shared/README.md` names the Finisher among the code's readers, `project/structure.md` counts `scripts/` again, and the item closes.
- No file the page runs changes in `shared/`; Name Graphics' and RE in Schools' builds carry the same code as before.

## Now

Updated: 2026-12-24

Next step: None.

Open question: None.

## Context and sources

- [This item's plan](../decisions.md)
- [The Finisher's half, VH-261](../../finisher/project/items/VH-261.md)
- [The item that added the shared code, UVT-15](UVT-15.md)
- [The shared code's table](../../shared/README.md)
- [The shared routines' tests](../../shared/core/language/preference.test.ts)
- [The key's own guard](../../scripts/shared-brand.test.mjs)

## Notes

- 2026-12-24 — The files, read at `91d7cf4e`. **Stage 1:** `scripts/shared-language.test.mjs` deleted, `scripts/finisher-sheet.test.mjs` new, `shared/core/language/preference.test.ts`. **Stage 2:** `shared/README.md`, `project/structure.md`, wish UVT-6.13's clause on the switch, and this item's record lines. `scripts/shared-brand.test.mjs`, which UVT-28 is changing, is not touched: since VH-260 it reads no Finisher file.
- 2026-12-24 — What the retired test's 33 cases held, and what holds each now. **`compile.ts` and `intl.ts` byte for byte, the three routines body for body, the three declarations whole, and the values when run:** nothing left to compare; the shared code is held by its own tests beside it, which every tool's gate runs. **The names and the default:** `shared/core/language/options.test.ts`. **The two saved-language routines' key, never defaulted:** stage 1's new check. **The three routines' parameters by name, order and kind:** dropped with the comparison; the compiler and the shared tests meet any change a page would. **`languages.ts` holding three declarations and nothing else:** dropped, since it guarded the comparison, not the page. **The 23 cases of the test's own parser:** they go with the parser.
- 2026-12-24 — Why a new test. The Finisher's `src/i18n/sheet.ts` will import from outside its folder, through Vite's module runner. `node scripts/translations.mjs check` reports a sheet it cannot read and still succeeds, and every present root test of the Finisher's rows uses a stand-in. The Finisher's own `tables.test.ts` runs the real sheet, but not through that runner, so a sheet the root cannot load would pass the gate; Name Graphics' real sheet has such a test already. It is a file of its own because UVT-19's lanes are changing `scripts/translations.test.mjs`.
- 2026-12-24 — Two plans drafted blind, Claude Opus 5.6's and Codex gpt-6.3-astra's. The new test is Codex's. Settled: Codex would keep the retired test's parser and hold the shared declarations to fixed text; not taken, since the compiler, the shared code's own tests and the key check fail on the faults that would change what a page does; the rest, such as a routine exported by another route, change nothing a person meets, and a frozen text would fail on a harmless edit.
- 2026-12-24 — Closed with VH-261, its commits on one branch so that they land in one push. Each new check was shown to fail on its own fault: a missing import in the sheet, messages dropped from it, and a default key in each of the two routines. `project/structure.md` counts `scripts/` at 31, other items' files among them; its other counts are not this item's.
