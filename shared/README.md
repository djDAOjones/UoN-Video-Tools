# shared/

The base every tool is built on, imported by path, never copied. Owned
by the parent's ledger (`../project/`, IDs `UVT-n`).

- Code any UoN video tool could use unchanged, by passing in its own
  settings, words and actions, starts here (PLAN-20). Code a tool already
  holds moves here whole, in three green steps, and leaves no copy: a
  parent commit adds it, its behaviour unchanged and the tool's own
  settings now required arguments, never defaults (UVT-29); a commit in
  that tool switches its imports, passes its settings and deletes its
  copy; a commit in the other tool takes it up. Where the tool's file also
  holds what only it knows, the routines move without the file (UVT-4,
  decisions 2026-12-03).
- `i18n/` is dev tooling for the translation register (UVT-4), run in
  Node: no page imports it. `i18n/register.json`, the register, and
  `i18n/tables/`, a table per product and language for the tools to read
  (VH-247, VNG-12), are written by the root's `scripts/translations.mjs`
  from every tool's rows (the Finisher's and, since UVT-17, Name
  Graphics'), never by hand; the root gate's `translations.mjs check` fails where a
  table is not as the register gives it.
- `shared/` imports from no tool; no tool imports from another. The ESLint
  rule `uvt/boundaries` (`../eslint.boundaries.js`) fails a crossing.
- `core/` names no browser, no Node and no package (UVT-31). The check is
  `tsconfig.core.json`, run by the root's `scripts/shared-core.test.mjs`; it
  names the six older files it leaves out, and nothing it reads may import
  them. `tsconfig.worker.json` holds `core/` to what a worker has, all but
  `core/language/preference.ts`, which takes a page's storage.
- A change here is a parent item, and it closes only with every tool's
  gate green. Each tool's gate runs the shared tests it depends on; the
  root gate runs them all, with `vitest.config.ts`, `tsconfig.json` and
  `env.d.ts` here.

| Path | From | Used by |
| --- | --- | --- |
| `core/diagnostics.ts`, `egress.ts`, `logger.ts`, `redact.ts`, each with its test, and `version.ts` | the Finisher's `src/core/`, at `349b3ae4` (UVT-2) | the Finisher (`9ad7635d`), Name Graphics (`730e4b44`) |
| `core/message-parts.ts`, with its test: a message cut at its placeholders, so a link can stand in one | the Finisher's `src/ui/accessibility-statement.ts`, at `ca50fd31` (UVT-41) | the proof page; the Finisher's switch is its own ledger's |
| `core/error-kind.ts` and `problem-report.ts`, each with its test: what is kept of an error, its kind alone, and a problem report's text, email link and lines | new; the text, the link and the browser's line from the Finisher's `src/ui/feedback.ts`, at `ca50fd31` (UVT-42) | the first, `diagnostics.ts`, `redact.ts`, `problem-report.ts`, `media/`, the page kit's `report-dialog` and the Finisher; the second, `report-dialog`: the Finisher's take-up is VH-262's |
| `styles/tokens.carbon.css` | the Finisher's `src/styles/`, at `349b3ae4` (UVT-2) | the Finisher (`9ad7635d`), Name Graphics (`730e4b44`) |
| `styles/carbon-theme.scss` and `styles/page.scss`: the page kit's look, as mixins a tool includes after its other styles: Carbon in the tool's own roles, and the page's rules with one mixin for each part that needs more than Carbon's | Name Graphics' `src/ui/theme.scss` and `src/styles/app.css`, the question's rules from RE in Schools' (UVT-25) | the proof page; RE in Schools' `src/ui/theme.scss`; the lobbies, `styles/page.scss` alone, through `lobby/kit.scss` (UVT-26); Name Graphics' take-up is VNG-16's |
| `ui/`: the page kit's parts, each with its test: `page-frame`, `status-line`, `choice`, `language-switcher`, `notice`, `machine-note`, `question`, `step`, `text-field` and `field-group`; and `checkbox` (UVT-38), its styles in `styles/parts/`, where the choice's line, swatch and lock have theirs; and `text-area` and `select` (UVT-40), theirs there too, with those of a `text-field` that keeps its help beside its problem or is locked; and `progress-bar` (UVT-39), its styles there too, over the browser's own `<progress>`, from the Finisher's; and `file-picker` (UVT-43), its styles there too, the browser's own file input in a box that takes a dropped file or says why not, whose `installDropZone` a page may use without the part, from the Finisher's; and `disclosure` and `help-tip` (UVT-41), theirs there too, a panel the page's address opens and a "?" whose text opens beneath it, whose rules, `help-tip-rules.ts`, a page may use without the part, from the lobbies' and the Finisher's; and `trim-range` (UVT-44), its styles there too, two of the browser's own range inputs above and below one bar, whose times, typed or reached by a key, are `trim-range-times`, which a page may use without the part, from the Finisher's; and `dialog` and `report-dialog` (UVT-42), theirs there too, the first over the browser's own `<dialog>`, the second a problem report in it, sent by the person's own email app or copied, both from the Finisher's. Words, marks, ids and actions are arguments; each file names where it came from | Name Graphics' `src/ui/`, the question from RE in Schools' (UVT-25) | as the styles, but the lobbies, which use none; RE in Schools uses `page-frame`, `status-line`, `notice`, `question`, `step`, `text-field`, `field-group`, `checkbox`, `text-area` and `progress-bar` (UVT-26) |
| `styles/parts/`: a style sheet for each part of UVT-38 to UVT-44, one mixin named `styles`, which loads what it needs of Carbon's; empty until its part is built | new (UVT-25) | the proof page |
| `gallery/`: the proof page, every part in every state it has, built in memory by `scripts/build-gallery.mjs` for the root's accessibility gate, which declares it in `tests/a11y/page-kit.mjs`; never published | new (UVT-25) | the root's gate |
| `brand/uon/`: the University's brand, told in `brand/uon/README.md`; `scripts/shared-brand.test.mjs` holds its stylesheets and assets to their SHA-256 | the Finisher's `src/styles/` and `src/assets/`, at `bba90167` (UVT-11), given these names by UVT-27; its `pack.json`, `typeface.css`, second names and tests from Name Graphics' `brands/uon/` (UVT-28) | the lobbies (UVT-11), RE in Schools (UVT-12) and the Finisher (VH-260); Name Graphics' take-up its VNG-17 |
| `brand/neutral/`, `brand/packs.mjs` and `brand/pack-tokens.ts`, each with its test, told in `brand/README.md`: the pack of no organisation, and what reads a pack for a build and for a test | Name Graphics' `brands/neutral/`, `scripts/brand-packs.mjs`, `packMarks` in `scripts/check-build.mjs` and `test/pack-tokens.ts` (UVT-28) | Name Graphics, from its VNG-17 |
| `core/language-preference.ts`: `LANGUAGE_PREFERENCE_KEY`, its value held by `scripts/shared-brand.test.mjs` | the Finisher's `src/config/languages.ts`, at `bba90167` (UVT-11) | the lobbies, from UVT-11's step 5, and the Finisher (VH-260) |
| `core/language/`: `compile.ts` and `intl.ts` (the table compiler and its `Intl` writers); `preference.ts` (`readLanguagePreference`, `writeLanguagePreference`, the key passed, never defaulted), `languages.ts` (`LanguageTag`, `DEFAULT_LANGUAGE`, `LANGUAGE_NAMES`) and `options.ts` (`languageOptions`); tested in `compile.test.ts`, `intl.test.ts`, `preference.test.ts` and `options.test.ts` (the names with the segments) | the Finisher's `src/i18n/` and `src/config/languages.ts`, and `src/ui/language-switcher.ts`'s `languageOptions`, at `f334d3f7` (UVT-15) | Name Graphics (VNG-4), the Finisher (VH-261) and the page kit's switcher (UVT-25) |
| `core/audio/`: the sound engine, twelve files, each setting a required argument, with its tests and, in `test/`, their signals and settings; and `core/media/output-verification.ts`, the finished file's sound check, with its test | the Finisher's `src/audio/` and `src/media/`, at `91d7cf4e` (UVT-32) | the Finisher, from VH-250's step 4; until then it runs its own copies |
| `core/media/` and `media/`, the reading and timing of a video, each routine with its test and every setting an argument. In `core/media/`: `conform.ts`, `framerate.ts`, `source-timeline.ts`, `kept-range.ts`, the types in `shortfall.ts`, `source-report.ts` and `content-class.ts`, and the error in `unreadable-file.ts`. In `media/`, which may name the browser and Mediabunny: `inspect.ts`, `isobmff.ts`, `matroska-cut.ts`, `ends-early.ts`, `output-integrity.ts`, `track-metadata.ts`, `freeze.ts`, `audio-frames.ts`, `content-class.ts`, `abort.ts`, `lanes.ts`, `kept-range-frames.ts`, and `test-helpers/`, three builders of small files for tests | the Finisher's `src/media/`, `src/config/presets.ts` and `test/helpers/`, at `b1fe2974` (UVT-33) | the Finisher (VH-250) |
| `media/`, the encoding, storing and saving of a video, each routine with its test and every setting an argument, the names a browser files a tool's jobs under included: `encoding.ts`, `codec-probe.ts`, `encoder-delay.ts`, `probe.ts`, `capability.ts`, `device-class.ts`, `clips.ts`, `composite.ts`, `opfs.ts`, `retained.ts`, `cancellation.ts`, `save.ts`, `keep-awake.ts` and `watchdog.ts`; and in `core/media/`, `preflight.ts` and the types in `capability-report.ts` | the Finisher's `src/media/`, `src/workers/` and `src/core/`, at `63200e72` (UVT-34) | the Finisher (VH-250) |
| `i18n/csv.ts` (`toCsv`, `parseCsv`, since taking a separator), `i18n/messages.ts` (`messagesOf`, `placeholdersOf`) and `i18n/workbook.ts` (the workbook writer, since given open columns under sheet protection), each with its test | the Finisher's `src/i18n/sheet.ts`, `src/i18n/compile.ts` and `scripts/strings-sheet.mjs`, at `df64e6a5` (UVT-4) | `i18n/` itself; the Finisher's switch is VH-247's, Name Graphics' take-up VNG-12's |
| `i18n/register.ts`, with its test: the register's model, its refresh from every tool's rows, its soundness and the rows a request takes | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/request.ts`, with its test: one language's change-only request as a protected workbook | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/read-workbook.ts`, with its test: a returned `.xlsx` read back as Excel, Numbers or Google Sheets saves it, bounded, no dependency | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/merge.ts`, with its test: a returned request's answers taken into the register, every other row reported, comments never stored | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/seed.ts`, with its test: a tool's shipped table taken in as machine drafts, each beside the English it was made from | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/tables.ts`, with its test: the register's table per product and language, each message by its tool's own key with its text and status | new (UVT-4) | the root's `scripts/translations.mjs` |
| `i18n/register.json` and `i18n/tables/*.json`: the register, seeded from the Finisher's shipped zh-Hans and ms-MY tables on 2026-12-03 and from Name Graphics' snapshot below on 2026-12-09, and its tables: the Finisher's editions' four, `finisher-staff.<tag>.json` and `finisher-student.<tag>.json`, and Name Graphics' two, `name-graphics.zh-Hans.json` and `name-graphics.ms-MY.json` (UVT-17) | generated (UVT-4, UVT-17) | the tools, from VH-247 and VNG-12; until then the Finisher and Name Graphics ship their own tables, the same words |
| `i18n/joins.json`: the rows two tools share, each a Finisher message and a Name Graphics one with the same English and meaning, `shared:<key>`; six today, the skip link, the switcher's label and status and the machine-translation note | new (UVT-17), written by hand after checking both Englishes, which `refresh` refuses to join where they differ | the root's `scripts/translations.mjs` |
| `i18n/seeds/name-graphics-vng-4.json`: Name Graphics' zh-Hans and ms-MY drafts as VNG-4 shipped them, each with the English it was made from, frozen | generated from Name Graphics' tables at `48e8867a` (UVT-17) | the root's `seed`, after the Finisher's drafts |
