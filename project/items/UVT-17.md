# UVT-17 — Name Graphics in the register: the root reads its rows, joins six with the Finisher's, takes VNG-4's drafts in

## Intent

Name Graphics' VNG-12 puts its words in the translation register every
tool shares (UVT-4), so its Chinese and Malay come from the same record
and colleagues as the Finisher's, and a word both tools say is translated
once. The register already knows Name Graphics as a tool and a product;
the root's `scripts/translations.mjs` reads only the Finisher, and no
joins file names the rows two tools share. The rules' Always ask a tool
item needing a shared change to raise a parent item, which ships first:
this is it, on the owner's word to Name Graphics' orchestrator on
2026-12-09, "VNG-12 next".

## Acceptance criteria

- `scripts/translations.mjs` reads Name Graphics' rows from `name-graphics/src/i18n/sheet.ts`'s `sheetRows()` through one adapter, `nameGraphicsSources()`, each row shown in the `name-graphics` product with its own `drawn`; a row without the row's shape or a boolean `drawn` is a note, which every write refuses and `check` reports; any fault in reading it a refusal. Every command reads both tools' rows.
- `shared/i18n/joins.json`: the six rows two tools share, `shared:<key>` for `app.skipLink`, `language.label`, `language.switched`, `language.machine.title`, `language.machine.text` and `language.machine.link`, each a Finisher message and a Name Graphics one with the same English and meaning; no other.
- VNG-4's drafts enter as machine drafts from a frozen snapshot, `shared/i18n/seeds/name-graphics-vng-4.json`, in the seed's `{ tool, tag, texts, madeFrom }` shape, taken from Name Graphics' three tables at `48e8867a` and proved equal to them before VNG-12 deletes them; `seed` reads it after the Finisher's drafts from then on.
- The register and its tables written by the script, never by hand: 538 rows (6 carried as joins, 5 added), Name Graphics' two tables `name-graphics.zh-Hans.json` and `name-graphics.ms-MY.json`, every one of their 22 texts VNG-4's, `reviewed` false in both; the Finisher's four tables byte for byte as before; a second seed changes nothing; `check` in step with both tools.
- Tests on fixtures in `scripts/translations.test.mjs`: Name Graphics' rows read and a row the register cannot take a note; the adapter's fault a refusal; the real sheet giving every message of Name Graphics' English table; a join carrying the Finisher's translation into both tools' tables, a join of two Englishes refused; the snapshot read, and a snapshot missing, unreadable or naming another tool refused.
- `shared/README.md`'s rows name the joins, the snapshot and Name Graphics' tables.
- No file under `finisher/` changes, nor anything the Finisher or the lobbies show; every tool's gate and the root's green; `node tools/check.mjs` 0 failures; each step reviewed as the model policy says.

## Now

Updated: 2026-12-09

Next step: None: shipped 2026-12-09 (trajectory), its plan `334dec75` and step 2 `06dab706`; Name Graphics' VNG-12 takes the tables up in its step 3, on origin's main.

Open question: None.

## Context and sources

- project/rules.md — the Always: a shared change is a parent item, which ships first
- project/decisions.md — UVT-4, 2026-12-03: the register, answer (b), the seed; UVT-16, 2026-12-09
- project/items/UVT-4.md
- project/items/UVT-16.md
- name-graphics/project/items/VNG-12.md
- name-graphics/project/decisions.md — VNG-12, 2026-12-09: the plan
- shared/i18n/register.ts
- scripts/translations.mjs

## Notes

- 2026-12-09 — Opened by VNG-12's chat under Name Graphics' orchestrator, on the owner's word "VNG-12 next" (2026-12-09). The plan was drafted blind by Claude Opus 5.5 and Codex `gpt-6.2-astra`, both high; Name Graphics' plan decision records the drafts' differences and how each was settled.
- 2026-12-09 — Step 2: on a disposable copy of the register at `48e8867a`, the seed wrote 538 rows (5 added, 6 carried), Name Graphics' two tables and the Finisher's four byte for byte; a second seed changed nothing; all 22 texts and the snapshot's 11 Englishes equal VNG-4's tables and English table; a zh-Hans request asked 538 rows, the joined ones shown for both tools. The same seed, run on the register, is this step's.
- 2026-12-09 — Closed against the criteria; the evidence is in the close commit's Verify and Checked lines. The order with UVT-16, which edits the same script: whichever lands second takes the other's `scripts/translations.mjs` and reruns its own proof against its own baseline.
