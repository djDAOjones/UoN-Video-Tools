# Structure — UoN Video Finisher

<!-- Written by hand on 2026-11-26 (VH-226) in tools/structure.mjs's form: below the repository's root that tool finds no `.git` of its own and walks the folder without the ignores, so it would count `samples/`, `release/` and `_archive/`. Counted with `git ls-files -co --exclude-standard -- finisher/`, its skip list applied (dot files and folders, `project/`, `node_modules/`, `dist/`). Directory counts include descendants; ./ counts root files only. Recounted `./` and the `src/` tree on 2026-12-24 (VH-250 step 3), `src/` and `src/i18n/` again the same day (VH-261), and `src/`, `src/audio/`, `src/media/` and `test/` for step 4. `src/`, its `adapters/`, `config/`, `core/` and `media/`, and `test/` recounted for step 5. Recounted `src/`, `src/adapters/` and `src/media/` for VH-250 step 6a, and `src/`, `src/config/`, `src/core/`, `src/media/` and `src/workers/` for 6b; the `src/` tree for step 7. `./` and `test/` recounted for step 9. -->

| Path | Files | Role |
| --- | --- | --- |
| `./` | 32 | the app shell (`index.html`), spike pages, Vite, TypeScript (`tsconfig.json` and the core, app and tests projects), ESLint and lint configs, the app pack's boundaries and Knip configs (`.dependency-cruiser.cjs`, `knip.json`, the first in the gate since VH-250's step 8, the second from its step 10), the contract (`AGENTS.md`, `CLAUDE.md`), `package.json` (the install is the root's) and the rulebooks `UI-STANDARDS.md` and `DEV-INFRASTRUCTURE.md` |
| `docs/` | 5 | the specification set — protected; docs/01-specification.md is authoritative, docs/02-technical-rationale.md the settled why, docs/03-open-decisions.md the human questions |
| `pm_skills/` | 37 | the frozen canon 4.9.2 record and framework copy, pinned by `project/migration/inventory.json`; never edited (`project/history.md`) |
| `pm_skills/integrations/` | 6 | canon workflows, frozen |
| `pm_skills/prompts/` | 14 | canon prompts, frozen |
| `pm_skills/scaffold/` | 4 | canon scaffold scripts, frozen (`pm_skills/scaffold/check-memory.mjs` still runs in the gate over the frozen memory) |
| `pm_skills/templates/` | 4 | canon templates, frozen |
| `public/` | 26 | static assets copied verbatim |
| `public/branding/` | 26 | the closing masters, browser-ready, stable URLs |
| `reviews/` | 14,615 | review dossiers and their evidence, by date; old absolute paths in them are history |
| `reviews/2026-08-26/` | 7 | the repository review and its critiques (VH-54 to VH-68) |
| `reviews/2026-10-01/` | 272 | the UX review, the spec gap review and VH-124's audit and screenshots |
| `reviews/2026-10-18/` | 7 | VH-105's translation sheets, sent and returned |
| `reviews/2026-10-20/` | 130 | Codex astra's audit, critique and design pass, with evidence |
| `reviews/2026-10-21/` | 49 | the Codex run's handoff and report, and its browser readings |
| `reviews/2026-10-22/` | 210 | design passes 1 and 2 and their evidence |
| `reviews/2026-10-24/` | 73 | Codex astra's briefs and checks for PLAN-8, VH-137 and VH-162 |
| `reviews/2026-10-25/` | 13,847 | design pass 3, its walker and measurements; two load logs tracked though the log pattern ignores them, on purpose (VH-226) |
| `reviews/2026-11-25/` | 20 | Phase 9's UX loops, the owner's sheet and the restructure prompt |
| `scripts/` | 11 | maintainer and gate scripts: placeholders, the temp-directory build, the Xerte package, the cross-engine runner, branding builds, the strings sheet and table |
| `src/` | 195 | the app |
| `src/acceptance/` | 5 | the §13 harness, dev-only |
| `src/adapters/` | 34 | what names the browser, Mediabunny or a worker (VH-250 step 7): the job worker and its typed protocol, the pipeline, audio planning, calibration, the branding, the title card's drawing, the finished file's name, the page's remembered language, the branding URL, the words for two drawing errors, and the shared file reader with the Finisher's formats and settings. Storing, saving, reading, encoders, clips, cancellation and retained results are in `../shared/media/` |
| `src/assets/` | 1 | a note: the logo, Lora and its licence are in `../shared/brand/uon/` (VH-260) |
| `src/audio/` | 10 | warnings, wrappers for the analyser and true-peak detector, and tests of the Finisher’s settings. The meter and chain are in `../shared/core/audio/` (VH-250 step 4) |
| `src/config/` | 24 | every tuneable value and the build's edition declaration in `src/config/edition-define.d.ts` |
| `src/core/` | 55 | decisions on plain values, with no browser name (`tsconfig.core.json`): the title cards' fit, the closing's place, the time estimate, why a job failed, too little sound; the logger, diagnostics, redaction, egress watch and version are `../shared/core/` (UVT-2) |
| `src/core/interface/` | 35 | what the page says and decides: panels' words, choices, checks and formatting, drawn by `src/ui/` and `src/main.ts` (VH-250 step 7) |
| `src/i18n/` | 7 | English, the loader of the other two languages' tables, and the translation sheet; the compiler and the number and date writers are `../shared/core/language/` (VH-261) |
| `src/offline/` | 6 | the service worker, its registration and the offline file list (VH-161) |
| `src/spike/` | 14 | maintainer probes, dev-only |
| `src/styles/` | 1 | `src/styles/app.css`; the brand's tokens are `../shared/brand/uon/`, the Carbon tokens `../shared/styles/` |
| `src/ui/` | 35 | what draws and drives the page: panels, the notification, the static words' binder, focus and scroll helpers; the React shell `src/ui/App.tsx` and its Carbon theme `src/ui/theme.scss` (VH-250), served by no page until VH-251 |
| `test/` | 13 | the Vitest suite, the TypeScript projects' and the boundaries' tests among it |
| `test/ebu3341/` | 2 | the EBU Tech 3341 acceptance harness — protected, never weakened |
| `tools/` | 15 | pm-skills 5.0.3's tools, the release's bytes |
| `verbs/` | 9 | pm-skills 5.0.3's verbs, the release's bytes |

## Entry points

- [`index.html`](../index.html) → [`src/main.ts`](../src/main.ts) — the whole UI, the worker client, the job lifecycle
- [`src/root.tsx`](../src/root.tsx) — the React entry (VH-250), loaded by no page until VH-251
- [`src/adapters/job.worker.ts`](../src/adapters/job.worker.ts) — the whole job
- [`package.json`](../package.json) — the scripts; npm run check is the gate
- [`README.md`](../README.md) — the product description
