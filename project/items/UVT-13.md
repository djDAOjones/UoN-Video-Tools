# UVT-13 — RE in Schools' accessibility: the pack's extended run and declarations, at AAA, in its own gate

## Intent

RE in Schools is on the preview by an exception the owner signed on
2026-12-08 (UVT-12, step 3): before the accessibility pack's run and
declarations, and with no captions. This item gives `re-schools/` the
pack as Name Graphics carries it, its gate running `npm run a11y` at
WCAG 2.2 AAA on every commit and in CI, every state, dialog, keyboard
function and journey declared with reviewed ARIA snapshots, each
failure fixed in the page, and the extended run done with the owner
and recorded, so the preview's exception holds for captions alone.

## Acceptance criteria

- `re-schools/` carries the pack: the pack's `a11y-*.mjs` tools, the harness in
  the tool's tests/a11y folder, its project/a11y folder with the catalogue and its own
  coverage file, the `a11y`, `a11y:sample`, `a11y:doctor` and
  `a11y:extended` scripts; `npm run a11y` in its `check`, so the root
  gate and CI run it, at level AAA.
- The gate serves a fresh build with the repository's placeholders
  (`RE_SCHOOLS_MEDIA=placeholder`) at the Pages base path, from the
  system's temporary folder, never the checkout, on 127.0.0.1 only;
  the same page locally and on CI, since the organisations' media is
  on no runner.
- The tool's `project.mjs` declares every state, dialog, keyboard
  function and journey, each with a reviewed snapshot; a state left
  undeclared is named in it with the reason. A recording is chosen
  through the real file input; the test recording is made at run time,
  with no media file committed and no new dependency.
- The coverage file declares every feature present or absent with its
  evidence; media present, captions (1.2.2) under the owner's signed
  exception as wish UVT-12.12, read as the report gives them.
- Every failure fixed in the product; no check weakened, test skipped
  or snapshot updated to pass; an exception is the owner's, recorded.
- `npm run a11y:extended` run in full, with the owner attending the
  VoiceOver journeys; the run kept at a bundle path the media check
  allows; the proposal reviewed, applied by hand and the merged file
  validated, or, with no valid proposal, the outcome recorded and no
  date advanced; the claim worded as
  `docs/accessibility.md` says, never "conforms".
- Each step: the root gate green, Codex's review per the model policy,
  `node tools/check.mjs --commit HEAD`, pushed, CI and the live page
  checked. UVT-12 stays open.

## Steps

1. The plan: this file, the backlog line in progress, the plan's
   decision, Codex's blind draft settled.
2. The pack installed and every state declared (the plan's steps 2
   and 3 as one, since the pack's gate fails each applicable row no
   journey claims, and most need a recording): tools, harness,
   catalogue, coverage file, `eslint.a11y.mjs`, the server
   (`serve-a11y.mjs`, port 4182), the scripts, the link script naming
   `re-schools`, the harness linted and type-checked; `npm run a11y`
   in the tool's `check`, held there by
   `scripts/deploy-workflow.test.mjs`; the test recording made in the
   pack's browser, first proved read (length and frame as made,
   Create enabled); the page before a recording, a recording read,
   refused, a trim and the title card refused, the render refused, the
   assets failed, working and Cancel by a held worker, the finished
   states by a labelled stand-in worker; post-interaction snapshots;
   keyboard functions and journeys, recovery included (a trim
   corrected, Create again after Cancel); failures fixed in the page.
   Every state light and dark, each proving the scheme it is drawn in.
3. `npm run a11y:sample` and any state it finds; `a11y:doctor`; the
   owner's attended `npm run a11y:extended`, the recording copied into
   an ignored folder for the media inventory and removed after; the run
   kept where the media check allows, its proposal handled as the
   acceptance criteria say, the suite outcome, statuses and
   completeness recorded, the release decision left to the owner; the
   close.

## Now

Updated: 2026-12-08

Next step: Step 3, `npm run a11y:sample`, `a11y:doctor` and the owner's attended extended run.

Open question: None until step 3's attended VoiceOver run, which needs the owner at the screen and keyboard.

## Context and sources

- [UVT-12's three steps and PLAN-17](../decisions.md)
- [The method](../../docs/accessibility.md)
- [The extended pack](../../docs/extended.md)
- [WCAG 2.2 AAA digest](../digests/wcag-2.2-aaa.md)
- [The tool's page](../../re-schools/src/ui/App.tsx)
- [The pattern: Name Graphics' declarations](../../name-graphics/tests/a11y/project.mjs)
- [The Finisher's file states](../../finisher/tests/a11y/project.mjs)

## Notes

- 2026-12-08 — Started from the orchestrating session's brief. Found: the fixture must run with no system ffmpeg (CI installs with `--ignore-scripts`, and the pinned ubuntu-24.04 image lists none today), so the Finisher's ffmpeg fixtures are no model; `re-schools/scripts/check-media.mjs` refuses any media file in `re-schools/` outside the pinned `public/` set; the pack's Chromium headless shell plays no H.264 or AAC and refuses H.264 encode. So the test recording is made in the pack's browser at run time (WebCodecs VP9 and Opus, muxed by the installed Mediabunny into an MP4) and a video cannot be finished there: the render's refusal is a real state, the finished ones need a stand-in worker. Codex's review of the plan found the page's dark scheme (`shared/brand/tokens.brand.css`), so every state is light and dark. `a11y:doctor --no-canary` at the root: engines, touch, media, flash capture and ai-review ready; VoiceOver awaits the canary; veraPDF, the iOS audit, Android and the native journey blocked.
- 2026-12-08 — Step 2. The pack's Tab walk counts each radio of a group as a stop (wish UVT-11.1) and reads a `<video controls>` as focus held (a new wish for pm-skills); the Finisher's radio groups fail it too, so they were no model. The owner chose the illustrations as buttons and the players with Carbon's own controls (decision, step 2). The plan's steps 2 and 3 merged, so the plan has three steps. The owner had P06 and CONF03 credited with the stand-in labelled, the real video checked in their Chrome trial (step 3), and sent Codex's recheck should-fixes to the wish list. The pack settles no raster or canvas graphic, so the owner had the page changed ("Yes, go with (a)"): the logo drawn inline as one path, as the lobby does, each preview's description shown as text, and Carbon's warning "!" cut out in the notification's ground.
