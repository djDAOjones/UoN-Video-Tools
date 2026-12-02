# Structure — Video Name Graphics

<!-- Written by hand on 2026-11-26 (VNG-11), recounted on 2026-11-27 (VNG-14) 2026-11-28 and 2026-11-30 (VNG-15) and 2026-12-02 (VNG-2), in tools/structure.mjs's form: below the repository's root that tool finds no `.git` of its own and walks the folder without the ignores. Counted with `git ls-files -co --exclude-standard -- name-graphics/`, its skip list applied (dot folders, `project/`, `node_modules/`, `dist/`). Directory counts include descendants; ./ counts root files only. -->

| Path | Files | Role |
| --- | --- | --- |
| `./` | 17 | the contract (AGENTS.md, CLAUDE.md), README.md, NEXT_STEPS.md, UI-STANDARDS.md, the page shell (`index.html`), `package.json` (what the folder uses, at the root's specifiers; the install is the root's), the TypeScript and ESLint configs on the root's bases (the core, app, tests and folder projects), the Vite config with the forms kind's merged in, Knip's from the pack, the accessibility pack's ESLint fragment, and the link checker |
| `a11y-evidence/` | 28 | the owner's attended extended accessibility runs, one folder each by date |
| `a11y-evidence/2026-12-01/` | 28 | the seventh run, Phase 13's close: the report, the doctor, the methods' output and the VoiceOver speech logs |
| `brands/` | 11 | the brand packs, one folder each; Vite's mode picks one (`scripts/brand-packs.mjs`) |
| `brands/neutral/` | 3 | the neutral pack: its rules, its data (no organisation, no logo) and its tokens, Carbon's grey ramp for every colour role |
| `brands/uon/` | 7 | the UoN pack, copied from the Finisher: its data, tokens, brand rules and their test, and its assets |
| `brands/uon/assets/` | 3 | the University's logo, Lora Bold and Lora's licence, byte for byte; protected |
| `docs/` | 2 | the accessibility pack's testing guide and its extended pack's setup |
| `scripts/` | 6 | the brand packs and the mode's choice of one; the gate's build check, the page built in a temporary folder at the Pages base path; the accessibility gate's server, that build held in memory and served as Pages serves it; and their types for the tests |
| `src/` | 8 | the React entry (`src/root.tsx`), the page's stylesheet, the core and the interface; the shared core and Carbon tokens come from `../shared/` |
| `src/core/` | 2 | the seed's logic, the version line's words, on the root's core layer, and its test |
| `src/styles/` | 1 | `src/styles/app.css` |
| `src/ui/` | 3 | the interface: the seed's page in Carbon React, the active pack's logo, and Carbon's theme on the pack's tokens |
| `test/` | 9 | the packs' tokens as drawn, the contrast test for every pack, the Carbon theme's mapping to the pack, the brand packs and the mode, the build check's findings, how the gate's server answers, the scheme states and the extended tools and journeys |
| `tests/` | 25 | the accessibility tests |
| `tests/a11y/` | 25 | the accessibility pack's copied harness and known-bad fixture, and this folder's declarations |
| `tools/` | 28 | pm-skills 5.0.3's tools and the accessibility and JSDoc packs', the release's bytes; never hand-edited |
| `verbs/` | 9 | pm-skills 5.0.3's verbs, the release's bytes; never hand-edited |

## Entry points

- `AGENTS.md` — the contract every session obeys
- `index.html` → `src/root.tsx` → `src/ui/App.tsx` — the page, React and Carbon React since VNG-15
- `tools/check.mjs` — the ledger's checker
