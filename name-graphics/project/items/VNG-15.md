# VNG-15 — The seed rebuilt on the stack: its page in React and Carbon React in the forms kind's layout, the neutral palette at AAA, `npm run a11y` in the gate

## Intent

The owner asked for the apps rebuilt "as though it was made with this
stack in the first place". Name Graphics is still its seed — a page
shell, the neutral palette and its contrast test — so it is rebuilt
first, proving React, Carbon React, the boundaries and the accessibility
gate on this repository before the Finisher's larger rebuild. Its later
items (VNG-2 to VNG-9) then build on the stack.

## Acceptance criteria

- Starts after VNG-14 and the parent's UVT-8, which installs Playwright's browser in CI for the accessibility command this item puts in the gate.
- The pilot proves the shared tooling, the theme and the accessibility gate on the root install; it does not prove the Finisher's trim, encode, cancel, save or offline behaviour, which VH-251 proves for itself.
- The seed's page rebuilt in React with Carbon React's components from the forms starter's entry, its logic in the core and its interface in the interface folder. The starter's sample model, validation and persistence adapter stay out, as VNG-14 kept them: nothing typed is stored.
- The neutral brand pack owns colour and typeface, as the rules say: the Carbon theme takes its tokens, never the reverse; text at 7:1, the 3 px focus outline, 44 px targets, motion stopped under reduced motion; the neutral build carrying no University name, logo, typeface or colour. The contrast test, which reads the two token files today, kept and joined by checks of the rendered Carbon controls in light and dark.
- tests/a11y/project.mjs declares the page's states, reviewed snapshots, keyboard functions and journeys; `npm run a11y`, the standard command, in the gate and CI, passing at AAA: a row that fails is fixed; an exception is carried only as the pack's own mechanism allows and the owner signs, never by lowering the level or silencing the command.
- The gate: typecheck over all five projects UVT-7 defines (core, app, workers, tests and the accessibility pack's tests), the React entry named apart from any `.ts` of the same basename, lint, boundaries, deadcode, test, the build checked in a temporary folder (never `dist/`), `npm run a11y`, the docs checks and the checker; CI running it; the preview at `/UoN-Video-Tools/name-graphics/` building.
- No language switcher and no step pattern here: they stay with VNG-4 and VNG-5, as the parent's UVT-6.13 lists them. Code the Finisher also needs, the theme first among it (the parent's wish-list names it), moves to `shared/` only as a parent item first, as the rules say.
- `npm run a11y:extended` at the phase close with the owner attending, its outcome dated, the coverage reconciled; Phase 13 closed against PLAN-13's Items, the next item named with a reason, `verbs/recall.md` run; `NEXT_STEPS.md` in this folder brought to the close, VNG-2 next once the Finisher's VH-129 ships (PLAN-16).
- No test deleted or skipped; `node tools/check.mjs` 0 failures; each step's Checked line.

## Now

Updated: 2026-11-30

Next step: the close — `npm run a11y:extended` again with the owner attending, after the third run's fix, its outcome dated and the coverage reconciled; Phase 13 closed against PLAN-13's Items; `verbs/recall.md`; `NEXT_STEPS.md` brought to the close.

Open question: None.

## Context and sources

- [The brand packs](../../brands/README.md)
- [The contrast test](../../test/contrast.test.ts)
- [The UI standards](../../UI-STANDARDS.md)

## Notes

- 2026-11-26 — Opened by PLAN-13.
- 2026-11-26 — Codex's review of the draft plan (gpt-6.2-astra): the pilot's narrower proof, the brand's ownership of colour and type, the starter's local-storage persistence, the rendered controls in both themes, this ledger's own extended run and close. Folded in above.
- 2026-11-26 — Codex's review of the record (gpt-6.2-astra): the dependency on UVT-8, the five typecheck projects, and the switcher and step pattern kept with VNG-4 and VNG-5. Folded in above.
- 2026-11-27 — VNG-14's forms step, by the orchestrator's ruling A, which the owner kept: `npm run typecheck` runs three of the five projects, the app, tests and accessibility harness, since UVT-7's entry check fails an empty project. This item's "all five" is met for the core here, its criterion putting the seed's logic in the core; the workers project joins with Name Graphics' first worker file (a wish-list line). This item's gate runs the projects that hold files, never an empty one.
- 2026-11-28 — Step 1: the seed's logic, the version line's words, in `src/core/version-line.ts`, tested first; `tsconfig.core.json` in `npm run typecheck` and the entry check, four of five projects, the workers with wish VNG-14.5; the wait on the parent's UVT-8 dropped from the backlog line, UVT-8 closed at `4db7ed43`.
- 2026-11-28 — Step 2: the seed's page in Carbon React (`SkipToContent`, `Heading`, `Stack`) served from `src/root.tsx`, the seed's entry, main.ts, folded in and removed; 47 Carbon colour tokens on the neutral pack's roles and Carbon's type on its faces, no IBM Plex, held by `test/carbon-theme.test.ts`, the tokens declared again on the header band; `npm run check:build` in the gate, the build in a temporary folder at the Pages base path, its findings tested. Codex's review found the skip link's outline at 1:1 on the band: it takes the band's roles.
- 2026-11-30 — PLAN-16, under the parent's PLAN-14 of 2026-11-30: VNG-2 follows this item's close and the Finisher's VH-129, no longer the parent's UVT-9; the `NEXT_STEPS.md` criterion reworded.
- 2026-11-30 — Step 3: `tests/a11y/project.mjs` declares the page in light and dark, served by `scripts/serve-build.mjs` from a fresh build held in memory at the Pages base path, seven journeys, P09 and P10 dated; the 21 features absent with evidence; `npm run a11y` in `npm run check` and so in CI. The first AAA run failed 2.5.5, SUP03, 1.4.10, 1.4.12 (Carbon's clipped 1 px skip link) and 1.4.8 (16 px between paragraphs): fixed in the page, the skip link whole and held above the window, the paragraphs at 1.5 times the line, a wish line for the shared token; `main` takes focus from the skip link, and the focused link's text is measured in each scheme (13.7:1). Then 42 checked, 0 failed, 24 unverified, 0 blocked. The sampler's skip-link findings stand (VNG-14.3).
- 2026-11-30 — Step 4: the VoiceOver journeys the attended run reads, in `tests/a11y/project.mjs` under `extended`, the second writer's draft fitted to step 3's states: read-page-vo (1.3.2, CONF04: the heading, the three paragraphs and the version line's product version, in order), heading-vo and landmarks-vo (1.3.1: the heading command, and the banner and the main landmark by VoiceOver's landmark move, each bound to its move), skip-link-name-vo (2.5.3) and skip-link-vo (2.1.1, 2.1.3, P06, CONF04), each from the light state, declared in WebKit and Chromium, ten speech logs. 2.4.1 is not claimed, the coverage file holding it not applicable. The skip journey judges what the press itself made VoiceOver say, the content's heading as a heading, so a press that did nothing or reloaded the page fails; the label is judged by its own journey alone, the press finding the link by its role. `test/vo-journeys.test.ts` holds that the extended command's own reader accepts them and the report's own matcher judges them so, without VoiceOver; the doctor without its canary reads vo blocked for the canary alone. Codex's reviews: five should-fixes, then two and a nit, then two, all taken; then a named region in main's place, answered by the gate's snapshot, and a nit.
- 2026-11-30 — The owner's first attended extended run, 2026-11-30: error, 28 checked, 4 failed, 34 unverified. Seven VoiceOver journeys waited on macOS's Automation prompts for Terminal over Playwright and Chromium, allowed mid-run: the fresh run sheet grants them first, and `tools/a11y-vo.mjs` keeps osascript's cause and, for the eighth, which missed the page, where VoiceOver was. Corrected from speech/03-landmarks-vo-webkit.json: landmarks-vo hears "main heading level 1" from its first move, VoiceOver passing over the empty banner (a wish line, for when the band holds a logo). The scheme states take the browser's forced system colours as drawn (Firefox, 1.4.1 and 1.4.8), and `tools/a11y-touch.mjs` takes the skip link's fragment for the same page (2.5.6); both tools depart from canon until upstream takes them (a wish line for pm-skills).
- 2026-11-30 — The owner's second attended extended run, at `4ca05c0a`: failed, 32 checked, 6 failed, 28 unverified; all ten VoiceOver journeys ran. Corrected from speech/01-read-page-vo-webkit.json, 02-heading-vo-webkit.json, 05-skip-link-vo-webkit.json and 07-heading-vo-chromium.json: the heading is expected role first, "heading level 1 Video Name Graphics", the skip journey's press phrase still one the link's name cannot supply. From speech/06-read-page-vo-chromium.json and 10-skip-link-vo-chromium.json: Chromium's entry interacted with the skip link itself, a harness fault; `tools/a11y-vo.mjs` now steps out once when an entry lands inside a page's item (a departure, added to the wish line for pm-skills).
- 2026-11-30 — The owner's third attended extended run, at `95eb67da`: error, 31 checked, 0 failed, 35 unverified; WebKit's five journeys passed. From speech/06-read-page-vo-chromium.json to 10-skip-link-vo-chromium.json: each Chromium entry stepped out, "Out of link Skip to main content", onto "skip to main content link", and the landing check rejected it, since VoiceOver's cursor text ends with the role; `tools/a11y-vo.mjs` now judges the landing by the item VoiceOver said it left, its name and role, one such item on the page. The run folder is kept in the lane as `run-2026-11-30-third/`.
