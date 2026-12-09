# UVT-16 — The root's Finisher adapter off what VH-247 retires: each row's own `drawn`, the seed from the frozen filled sheet

## Intent

The Finisher's VH-247 moves the Finisher onto the register's tables. Its
step 3 deletes what the root's `scripts/translations.mjs` still reads of
the Finisher: its shipped tables `finisher/src/i18n/zh-Hans.ts` and `finisher/src/i18n/ms-MY.ts`,
and the sheet routines `seed` uses. Its step 2 adds `drawn` to each row
`sheetRows()` gives. The rules' Always ask a tool item needing a shared
change to raise a parent item, which ships first: this is it, the
Finisher's wish VH-247.2, asked for by VH-247's chat on 2026-12-09 and
opened on the owner's word in chat on the root on 2026-12-08, "Yes, start VH-247". It lands between VH-247's step 2 and its step 3.

## Acceptance criteria

- `finisherRows()` takes each row's `drawn` from the row `sheetRows()` gives, a boolean; `FINISHER_DRAWN` is retired. A row without a boolean `drawn` is a note, as a staff word naming no message is: a write refuses, `check` reports it. Since every write refuses a note, step 2 lands only once VH-247's step 2, which gives every row its `drawn`, is on origin/main: the order is VH-247's step 2, this item, VH-247's step 3.
- `seed`'s drafts come from the Finisher's frozen filled sheet, `finisher/reviews/2026-10-18/VH-105-strings-filled.csv`, read as a file and parsed with `shared/i18n/csv.ts`: each language's draft from its column and the English it was made from from the English column, the columns' headings the root's own. Nothing of `finisher/src/i18n/sheet.ts` but `sheetRows()`, and neither shipped table, is read.
- After it, the root reads of the Finisher only `sheetRows()` (key, where, English, notes, drawn), `STAFF_ONLY_KEYS` and the filled sheet's text.
- The handoff runs the real adapter: a seed with `--today 2026-12-03` into a register that does not yet exist, in a disposable folder, writes a register and four tables equal to the committed ones, and a second seed there changes nothing.
- Tests on fixtures: the flag read, a row without one a note, the seed's drafts from a sheet, a sheet without a language's column or a draft refused; the fake Finisher reduced to what is read.
- No file under `finisher/` or `name-graphics/` changes; every tool's gate and the root's green; `node tools/check.mjs` 0 failures; each step reviewed as the model policy says.

## Now

Updated: 2026-12-09

Next step: None.

Open question: None.

## Context and sources

- project/rules.md — the Always: a shared change is a parent item, which ships first
- project/decisions.md — UVT-4, 2026-12-03: the register, answer (b), the seed
- The Finisher's decisions, 2026-12-09, VH-247 — The plan (`a035cb34`, on VH-247's lane branch)
- project/items/UVT-4.md

## Notes

- 2026-12-09 — Opened on VH-247's request from its lane, under the owner's word in chat on the root on 2026-12-08, which is in force for this item: "Yes, start VH-247". Earlier, on 2026-12-03, in force for the shared work: "I am blocked on VNG items as I cant do clipchamp right now. is it possible you develop other items for the shared codebase? please undertake continuous work as I am going to bed". No other instruction of the owner's is recorded for it.
- 2026-12-09 — Shipped: the plan `48e8867a`, step 2 `a46e3582` on VH-247's step 2 `9ee56b5f`. The handoff through the real Finisher: `check` in step; a seed with `--today 2026-12-03` into a register not there before wrote a register and four tables byte-equal to the committed ones; a second seed changed nothing. VH-247's step 3 (`e68e8cc3`) then deleted the Finisher's shipped tables and sheet routines, and VH-247 closed at `4f6c096c`. Open: its wishes in project/wish-list.md — `shared/README.md`'s rows once VH-247 closes, the gates' fixed ports, and UVT-11's two path warnings.
