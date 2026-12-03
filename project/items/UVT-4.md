# UVT-4 — The translation register: one record of every tool's words, and change-only requests to the colleagues

## Intent

Colleagues at the campuses will check the tools' Chinese and Malay. On
the owner's word of 2026-11-26, every tool's words go into one register
owned by this ledger, in `shared/`, so a word two tools share is
translated once, and each colleague is asked only for what is new,
changed or unreviewed in their language. The tools' halves are VH-247
and VNG-12, each blocked on this item.

## Acceptance criteria

- One register in the repository, one row per message, built from each tool's English table by a script, never kept by hand. Each row: the key; which tools use it (the Finisher, its student edition, Name Graphics; a message two tools share is one row); the English; where it shows; the translator's note; whether it is drawn into a video or graphic; when the English last changed and a fingerprint of it. For each language: the translation, its status (machine draft, reviewed, out of date), when it was reviewed, and the fingerprint of the English it was made from.
- When a tool's English changes, the script gives the row a new fingerprint and date and marks every language's translation out of date, keeping the old one as a starting point.
- A request is one Excel workbook per language, holding only that language's new, out-of-date and unreviewed rows: which tools, where it shows, the note, the English now, the English before (for a changed row), the current translation to correct, a column for the answer and one for comments; the key and fingerprint in locked columns.
- A returned workbook is merged by a script: a row is taken only if its fingerprint still matches (otherwise reported as changed while out for translation), its placeholders are checked, and it is marked reviewed with the date. The tools' zh-Hans and ms-MY tables are written from the register; the gate fails if a table and the register disagree.
- The register records that a row was reviewed and when, not the colleague's name, unless the owner says otherwise: the repository is public.
- The Finisher's sheet and scripts (`finisher/src/i18n/sheet.ts`, `finisher/scripts/strings-sheet.mjs`, `finisher/scripts/strings-table.mjs`) are the starting point, moved to `shared/` in three green steps, not rewritten.
- Every tool's gate and the root gate green.

## Now

Updated: 2026-12-03

Next step: none: shipped 2026-12-03 (trajectory), its five steps `706af339`, `0c7198c5`, `0f67aa4f`, `19dc20ed` and `caa0246d`. The tools take the tables up in VH-247 and VNG-12, each in its own ledger, no longer waiting on this item; the colleagues' first round is UVT-5.

Open question: none. Questions 1, 3, 4 and 5 stand at their defaults, as the owner left them.

## Context and sources

- [The owner's words and choices, 2026-11-26](../../RESTRUCTURE-LOG.md)
- [The Finisher's half, VH-247](../../finisher/project/items/VH-247.md)
- [Name Graphics' half, VNG-12](../../name-graphics/project/items/VNG-12.md)
- [The Finisher's sheet](../../finisher/src/i18n/sheet.ts)

## Notes

- 2026-11-26 — Opened at the founding (INTAKE) from the item the restructure log wrote down for stage 6; the decisions are PLAN-10 in the Finisher and PLAN-2 in Name Graphics. The owner's words: "I have collegues willing to help with translation - how should that be managed accross apps? a single excel for all the apps with a field for which app(s)? it would be good to date translation so updated translation requests are only requested on parts needed". He chose "Stage 6 first (Recommended)" and "Requests of changes only (Recommended)".
- 2026-11-30 — PLAN-14: this item follows VH-129 and no longer waits on Phase 11's close (UVT-9).
- 2026-12-03 — Started on the owner's words in chat on the root: "I am blocked on VNG items as I cant do clipchamp right now. is it possible you develop other items for the shared codebase? please undertake continuous work as I am going to bed", then "on translation - scope out if we should implement language packs". VH-129 shipped on 2026-12-02, so the wait is over. The plan, its blind drafts, the owner's five questions and the language-pack scoping are the decision of this date; the Finisher's files the plan reads are at `df64e6a5`.
- 2026-12-03 — Closed against the criteria. The register, the change-only request and the merge are in `shared/i18n/` and `scripts/translations.mjs`; the tables are written from the register into `shared/i18n/tables/`, and the tools' own zh-Hans and ms-MY tables switch to them in VH-247 and VNG-12, as answer (b) has it; the Finisher's sheet routines are added to `shared/` (`706af339`), the first of the three green steps, the switch and the take-up being VH-247's. The register records no colleague's name. Every gate green at `caa0246d`.
