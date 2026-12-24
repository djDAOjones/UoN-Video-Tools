# UVT-5 — The colleagues' first round: who checks zh-Hans and ms-MY, the first request, the answers merged

## Intent

The first use of the register (UVT-4): the colleagues review the
machine-drafted Chinese and Malay, so each language's "machine
translated" note can come off. The owner's to run; sessions prepare the
workbooks and merge what comes back.

## Acceptance criteria

- The owner names who checks zh-Hans and who checks ms-MY.
- The first request goes once VH-129's words are in, so the student edition's words are in it.
- The returned workbooks are merged by UVT-4's script, every rejected row reported.
- Each language's "machine translated" note is lifted once all its rows are reviewed (the Finisher's wish VH-105.2).
- Name Graphics' words join a later round as its page settles; only what changed is asked for.

## Now

Updated: 2026-12-03

Next step: the owner names the colleagues; then `node scripts/translations.mjs request <tag> <folder>` writes each language's workbook. UVT-4 shipped on 2026-12-03, and VH-129's words are in its register: 533 rows, the student edition's 525 among them, each a machine draft in zh-Hans and ms-MY.

Open question: Owner: who checks zh-Hans, and who checks ms-MY?

## Context and sources

- [The register, UVT-4](UVT-4.md)
- [The owner's words, 2026-11-26](../../RESTRUCTURE-LOG.md)

## Notes

- 2026-11-26 — Opened at the founding (INTAKE) from the item the restructure log wrote down for stage 6.
- 2026-12-24 — At 02:19 the owner answered "Not yet" to whether he knows who will check the Chinese and the Malay; no decision, the question stays open and the pages keep their "machine translated" note.
