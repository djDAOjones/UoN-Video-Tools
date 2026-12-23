# UVT-13 — RE in Schools' accessibility: the pack's extended run and declarations, at AAA, in its own gate

## Intent

RE in Schools is on the preview by an exception the owner signed on
2026-12-08 (UVT-12, step 3): before the accessibility pack's run and
declarations, and with no captions. This item gives `re-schools/` the
pack as Name Graphics carries it, its gate running `npm run a11y` at
WCAG 2.2 AAA on every commit and in CI, every state, dialog, keyboard
function and journey declared with reviewed ARIA snapshots, each
failure fixed in the page, and the extended run done with the owner
and recorded. Since 2026-12-23, by the owner's ruling (decisions),
captions on a finished video are its maker's, added afterwards, and no
feature this tool waits for; what the page's own player owes is the
owner's to settle at the sitting.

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
  evidence; media present, the media method's results for 1.2.2,
  1.2.3, 1.2.5 and 1.2.8 as the page plays a recording read as the
  report gives them, with the owner's disposition of those rows at the
  checklist's second line; the maker adds captions to a finished video
  afterwards (the owner's ruling of 2026-12-23, decisions; wish
  UVT-12.12 retired).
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

   Done unattended (step 3, prep): the sample and `a11y:doctor
   --no-canary` (Notes); SUP05 checked by a new j-forms journey; five
   VoiceOver journeys and the media item declared in
   `tests/a11y/project.mjs`, valid but not yet heard. Of 85 applicable
   rows, 32 stay unverified after the gate. The owner's sitting, in
   `re-schools/`, VoiceOver free and nothing else speaking: two full
   attended runs of about 30 minutes each and a short VoiceOver-only
   one, mostly hands off, with the session's work between them.

   - [ ] Decide where the run is kept. Its bundle
     (a11y-evidence/, a folder per date) holds PNG and text files, which
     `check:media` refuses in `re-schools/`. (a) Allow that path, and
     only it, for those kinds, in the working-tree and git checks, so
     the proposal can be applied (recommended); (b) keep the run
     outside the repository, record its outcome and digest, apply no
     proposal and advance no date, a decision against the acceptance
     criteria, which ask for the bundle kept.
   - [ ] Decide on the media rows. With the test recording declared,
     the media method passes 1.2.1 and fails 1.2.2, 1.2.3, 1.2.5 and
     1.2.8 (no captions, description or alternative). 1.2.2 is under
     the signed exception; 1.2.3, 1.2.5 and 1.2.8 need an exception
     or a feature. The owner's ruling of 2026-12-23 (decisions) makes
     captions the maker's and speaks of the finished video; whether it
     covers all four as the page plays the recording is the owner's to
     say here, or an exception to sign, or a feature to ask for.
   - [ ] Chrome trial with a real recording, on the live page: choose
     it, type a title, pick an illustration, Create, play the result
     to the end, save it and open the saved MP4. Say pass or fail
     for the whole task (P06, CONF03), the music under speech
     (1.4.7) and the judgement rows 1.3.3, 1.4.5, 1.4.9, 2.4.10,
     3.1.3 to 3.1.6 and CONF01, and whether participant testing
     (P08) was done. The session records P06, CONF03 and CONF01 here
     (no sheet takes them) and writes the sheet and participation
     files.
   - [ ] Copy the test recording in, kept until the final full run ends:
     `mkdir -p a11y-media && cp "$TMPDIR/uon-video-tools-a11y/re-schools-vp9-opus-640x360-6s-25fps.mp4" a11y-media/recording.mp4`
   - [ ] First run, the first reading: `npm run a11y:extended`. Its
     own doctor speaks the canary; then hands off while VoiceOver
     runs nine passes (five journeys, Tab in Chromium only). Its suite
     fails: no journey yet claims the required 4.1.2, 4.1.3 or P06,
     so they read not run. Firefox and WebKit may also fail the
     render's refusal and WebKit's Tab (wishes UVT-13.6, UVT-13.7).
   - [ ] Between the runs, the session: the speech logs read and any
     phrase fixed, naming its log; journeys written for 4.1.2 (an
     illustration chosen, its new state said), 4.1.3 and SUP05 (the
     render's status said) and P06 (the whole task with VoiceOver);
     the AI review's candidates (SUP01) and the results folder.
   - [ ] Reading of the new journeys, with the owner:
     `npm run a11y:extended -- --only vo`, and their phrases fixed
     from its logs. A narrowed run always exits non-zero: judge it
     by its speech logs.
   - [ ] Final run:
     `npm run a11y:extended -- --results <the session's folder>`.
   - [ ] `rm -rf a11y-media`.

   Then the session: the proposal applied and the run kept (or (b)),
   the outcome recorded, the close. Unverified after it by design:
   ten record rows (P01 to P05, P07, P09 to P11, CONF02); 1.2.6,
   1.2.7, P08 and CONF05's human part, which need people or
   platforms the owner lacks; and the judgement rows, whose sheet is
   shown but never counted.

## Now

Updated: 2026-12-23

Next step: Step 3, the owner's sitting, the checklist under Steps, item 3; the sample and the doctor are done.

Open question: Owner: the checklist's first two lines, where the run is kept and the media rows 1.2.2, 1.2.3, 1.2.5 and 1.2.8: whether the ruling of 2026-12-23 (decisions) covers them as the page plays the recording. The owner deferred the sitting on 2026-12-08; it is outstanding.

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
- 2026-12-08 — Step 3, the unattended half. `npm run a11y:sample` first refused its config, copied from Name Graphics (`maxStates: 5` against twenty declared states); it now walks the page two clicks deep. Its first walk inherited the last declared state's route refusing the media, so the previews never drew and each click on them timed out; each state now clears what another state's steps left, the media-failed state opens first and a state that leaves nothing last, and the pack's habit is wish UVT-13.9. The clean walk: 13 states, the twenty declared as ten trees (light and dark differ in no role or name) and three undeclared, a preview playing, left so with the reason in `project.mjs`; 50 relations failed, every one the skip link above the window, which the default render itself reads as covered (wish UVT-13.8); the media-failed state unstable, its notice naming the browser's first error (wish UVT-13.10). `a11y:doctor --no-canary`: engines, touch, media, flash capture and AI review ready; vo blocked until its canary is heard; pdf, the iOS audit, Android and the native journey blocked, their features absent. SUP05 was unverified only because no journey claimed it: `work-kept-through-errors` (j-forms) now does. The extended declarations were missing: five VoiceOver journeys and the test recording's media item added, checked by the extended command's own validator, not yet heard. Codex's review 8 failed the first draft: four journeys left seven required vo rows unclaimed and credited P06 by a skip link, the checklist predicted the wrong media outcomes, put the AI review after the only run and offered a bundle kept outside the repository as if a proposal could still be applied. Its recheck (9) failed the answer: a bound phrase pair one keypress cannot give twice, plain Tab in WebKit, a native checkbox for 4.1.2, and a first run that cannot read journeys not yet written. Settled: five journeys, Tab in Chromium only; 4.1.2, 4.1.3, SUP05 and P06 written by the session between the runs and read in a short VoiceOver-only run before the final one. The bundle path the command names, a11y-evidence/, a folder per date,, would hold PNG and text files, which the media check refuses in this folder: the owner's choice before the run is kept.
- 2026-12-23 — The owner's words in chat: "The app needs to be fully accessible, it's just the accessibility of the video produced is not the responsibility of the app, aside from any text it puts on. Captions are not part of this app and for the user to implement after." (decisions). The wish for captions carried into the video is retired. Still to do with it, in the next step: the coverage file's media rows as the report gives them; the checklist's second line put to the owner; the comments that cite the retired wish reworded (`re-schools/src/ui/App.tsx`, `re-schools/src/ui/Player.tsx`, `re-schools/tests/a11y/project.mjs`, `re-schools/project/a11y/coverage.json`).
- 2026-12-23 — The ruling's unattended part, done: the comments that cited wish UVT-12.12 (`re-schools/src/ui/App.tsx`, `re-schools/src/ui/Player.tsx`, `re-schools/tests/a11y/project.mjs`) and the coverage file's media evidence now say the ruling; no check, row, state or exception changed. The media method, run by itself on the test recording, passed 1.2.1 and failed 1.2.2 (no caption file), 1.2.3 (no description track or media alternative), 1.2.5 (no audio description) and 1.2.8 (no linked text alternative), as the checklist's second line says; the rows' results stay empty until the owner's extended run is kept. What is left of the item is the owner's sitting.
