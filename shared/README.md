# shared/

Code two tools need, imported by path, never copied. Owned by the
parent's ledger (`../project/`, IDs `UVT-n`).

- A file moves here when a second tool needs it, in three green steps: a
  parent commit adds it in the bytes of the tool that had it; a commit in
  that tool switches its imports and deletes its copy; a commit in the
  other tool takes it up. Where the tool's file also holds what only it
  knows, the routines move without the file, each body unchanged but for
  its types (UVT-4, decisions 2026-12-03).
- `i18n/` is dev tooling for the translation register (UVT-4), run in
  Node: no page imports it.
- `shared/` imports from no tool; no tool imports from another. The ESLint
  rule `uvt/boundaries` (`../eslint.boundaries.js`) fails a crossing.
- A change here is a parent item, and it closes only with every tool's
  gate green. Each tool's gate runs the shared tests it depends on; the
  root gate runs them all, with `vitest.config.ts`, `tsconfig.json` and
  `env.d.ts` here.

| Path | From | Used by |
| --- | --- | --- |
| `core/diagnostics.ts`, `egress.ts`, `logger.ts`, `redact.ts`, each with its test, and `version.ts` | the Finisher's `src/core/`, at `349b3ae4` (UVT-2) | the Finisher (`9ad7635d`), Name Graphics (`730e4b44`) |
| `styles/tokens.carbon.css` | the Finisher's `src/styles/`, at `349b3ae4` (UVT-2) | the Finisher (`9ad7635d`), Name Graphics (`730e4b44`) |
| `i18n/csv.ts` (`toCsv`, `parseCsv`, since taking a separator), `i18n/messages.ts` (`messagesOf`, `placeholdersOf`) and `i18n/workbook.ts` (the workbook writer, since given open columns under sheet protection), each with its test | the Finisher's `src/i18n/sheet.ts`, `src/i18n/compile.ts` and `scripts/strings-sheet.mjs`, at `df64e6a5` (UVT-4) | `i18n/` itself; the Finisher's switch is VH-247's, Name Graphics' take-up VNG-12's |
| `i18n/register.ts`, with its test: the register's model, its refresh from every tool's rows, its soundness and the rows a request takes | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/request.ts`, with its test: one language's change-only request as a protected workbook | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/read-workbook.ts`, with its test: a returned `.xlsx` read back as Excel, Numbers or Google Sheets saves it, bounded, no dependency | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/merge.ts`, with its test: a returned request's answers taken into the register, every other row reported, comments never stored | new (UVT-4) | the root's `scripts/translations.mjs` |
