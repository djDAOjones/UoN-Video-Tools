# UVT-29 — The engine's map: file by file, what of the Finisher goes to `shared/` and what stays, before VH-250's step 3

## Intent

The Finisher's rebuild (VH-250) is about to move every file of its engine:
the sound, media, offline and worker code. General code now starts in
`shared/` (PLAN-20), so this map says where each file goes before any
moves, and each file moves once.

## Acceptance criteria

- Every file under `finisher/src/audio`, `core`, `media`, `offline` and `workers` that is not a test has one row: where it goes, the settings it reads and how they arrive, its tests, and the RE in Schools file it replaces, if any.
- Each row's settings are listed from the code.
- The moves are cut into items, in an order that keeps `main` green.
- VH-250's remaining steps are restated against the map.

## Now

Updated: 2026-12-24

Next step: None. UVT-31 to UVT-35 hold the moves.

Open question: None.

## The map in short

Read at `ae6fed16`, unchanged at `b1fe2974`: 51 files.

| Where | Files |
| --- | --- |
| To `shared/`, whole | 38 |
| Split: a named part to `shared/`, the rest stays | 6 |
| Stay in `finisher/` | 7 |

- **The test of "general"** is PLAN-20's: another tool could use it unchanged, passing in its own settings, words and actions.
- **RE in Schools gains less than its file names suggest.** Read side by side, one of its files could be replaced soon (`encoder-delay.ts`), two in part, and the rest do a different job. The case for these moves is one home for the engine, not code deleted now.
- **Three folders.** shared/core/audio/ and shared/core/media/ name no browser and no package. shared/media/ may use the browser and mediabunny. shared/offline/ holds the offline files.

## How a setting arrives

- **As a required argument, with no default.** A default in `shared/` would be one tool's number in every tool's code. The numbers stay in `finisher/src/config/`.
- **Two exceptions, `truepeak.ts` and `analyse.ts`.** The EBU harness builds both without the clipping level (`finisher/test/ebu3341/tech3341.test.ts`, lines 39, 277), so the Finisher keeps a thin wrapper for each that passes the number, and the harness's calls do not change.
- **A caller that moves takes on what it calls.** Where a row says "for" another file, it needs that file's settings only to hand them on.
- **Safety limits and the facts of a format or standard stay in the file:** the meter's constants, the Matroska and MP4 markers, `isobmff.ts`'s scan limits (28, 39).
- **Names a browser already files things under** (`uon-video-helper-jobs`, `opfs-job:`, `uon-video-helper`) are passed in and never change: a new name would orphan what a person has stored (VH-225).

Below, "10; 20, 30" means imported on line 10 and used on lines 20 and 30. A test marked † reads Finisher settings, by name or through a default, which `shared/` may not import: its general cases move with values of their own, and the cases that prove the Finisher's numbers stay.

## Sound — `finisher/src/audio/`

Going to shared/core/audio/. RE in Schools has no counterpart: it plays finished sound at fixed gains (wish UVT-12.5 would change that).

| File | Goes | Settings that become arguments | Tests |
| --- | --- | --- | --- |
| `biquad.ts` | whole, byte for byte | none | none of its own; the filters' |
| `kweighting.ts`, protected | whole, byte for byte | none | `kweighting.test.ts` |
| `loudness.ts`, protected | whole, byte for byte | none | `loudness.test.ts` |
| `truepeak.ts`, protected | whole, its one change the argument; the wrapper stays | `WARNING_THRESHOLDS.clippingDbtp` (16; 205) | `truepeak.test.ts` † |
| `analyse.ts` | whole; a wrapper stays | the same clipping level, for `truepeak.ts` (53) | `analyse.test.ts` |
| `highpass.ts` | whole | `HIGH_PASS_HZ` (13; 17, 34) | `highpass.test.ts` † |
| `compressor.ts` | whole | `COMPRESSOR` (20; 63-68) | `compressor.test.ts` † |
| `limiter.ts` | whole | `LIMITER` (18; 106-108) | `limiter.test.ts` † |
| `macrolevel.ts` | whole | `MACRO_LEVEL` (31; 51, 62, 67, 75, 90, 132, 137, 143) | `macrolevel.test.ts` † |
| `chain.ts` | whole | `HIGH_PASS_HZ`, `COMPRESSOR` and `LIMITER`, for the three files it builds without them (52, 54, 59) | `chain.test.ts` † |
| `gain-solve.ts` | whole | `GAIN_SOLVE`, `TARGET_INTEGRATED_LUFS` (35; 76, 78, 106, 112, 121, 122, 131) | `gain-solve.test.ts` † |
| `decode-damage.ts` | whole | `DECODE_DAMAGE` (30; 65) | `decode-damage.test.ts` † |
| `warnings.ts` | **stays** | none: it reads `HEAVY_LIMITING_LU`, `MINIMUM_GAP_DEPTH_LU` and `WARNING_THRESHOLDS` (13) | `warnings.test.ts` |

`warnings.ts` is the specification's own list of what to tell a person (§5.4), with the Finisher's codes.

## Wake lock and watchdog — `finisher/src/core/`

| File | Goes | Settings | Tests | RE in Schools |
| --- | --- | --- | --- | --- |
| `keep-awake.ts` | shared/media/, whole | none | its own | none: it has no wake lock |
| `watchdog.ts` | shared/media/, whole | none | its own | none |

## Media — `finisher/src/media/`

### Whole, to shared/core/media/

| File | Settings that become arguments | Tests | RE in Schools |
| --- | --- | --- | --- |
| `conform.ts` | none | its own | `re-schools/src/core/frame.ts` does a different job |
| `framerate.ts` | its own `STANDARD_FRAME_RATES` (22) | its own † | the same: it keeps rates the Finisher rounds |
| `source-timeline.ts` | none | its own | `re-schools/src/core/source-sound.ts` does a different job |
| `kept-range.ts` | `KEPT_EDGE_TOLERANCE_SECONDS`, `KEPT_MIN_SECONDS` (17; 64, 66, 77, 78) | its own † | `re-schools/src/core/trim.ts` reads typed fields: a different job |
| `output-verification.ts` | `INTEGRATED_TOLERANCE_LU`, `PEAK_RESCUE`, `TARGET_INTEGRATED_LUFS`, `TRUE_PEAK_CEILING_DBTP` (11-14; 52, 68, 72, 102-110) | its own † | none: it does not check its output |

### Whole, to shared/media/

| File | Settings that become arguments | Tests | RE in Schools |
| --- | --- | --- | --- |
| `audio-frames.ts` | none | **none** | part of `re-schools/src/workers/pipeline.ts`, once it can turn mono into two channels |
| `capability.ts` | none; `detectDeviceClass` (72) runs only on a page, so it takes a file of its own | **none** | part of `re-schools/src/workers/pipeline.ts`, which asks mediabunny instead |
| `codec-probe.ts` | `CODEC_PROBE`, `ENCODE_TRUE_PEAK_HEADROOM_DB`, `LIMITER`, `TRUE_PEAK_CEILING_DBTP` (33-36; 63, 142-148, 329); the clipping level, for `analyse.ts` (188, 317) | its own † | none |
| `composite.ts` | none; `BrandingCompositor` takes a neutral name | its own | none |
| `content-class.ts` | the eight `CONTENT_*` thresholds (21-28; 74-81, 98-109, 195, 210, 212). `ContentClass` (`finisher/src/config/presets.ts`, line 24) takes a file of its own in shared/core/media/, since the presets need it and may not reach mediabunny | its own † | none |
| `encoder-delay.ts` | its own probe numbers (41-43, 75, 77, 108) | **none** | **`re-schools/src/workers/encoder-delay.ts`** (below) |
| `encoding.ts` | the codec string, `KEYFRAME_INTERVAL_SECONDS`, `OUTPUT_SAMPLE_RATE` and the preset's bitrates (17-21; 50, 52, 90-96) | its own † | part of `re-schools/src/workers/pipeline.ts`, not compared in detail |
| `freeze.ts` | its own three numbers (27, 35, 38), which belong in settings | its own † | none |
| `inspect.ts` | its own `ACCEPTED_FORMATS` (41); the sentence at 251, which says this tool adds branding; the two settings of `matroska-cut.ts` (350) and the rates of `framerate.ts` (320), for them | its own | none: `re-schools/src/workers/pipeline.ts` has a smaller check |
| `isobmff.ts` | none | its own | none |
| `matroska-cut.ts` | `ENDS_EARLY_MARGIN_SECONDS`, `MATROSKA_CUT_READ` (29; 210, 221, 223, 227) | its own † | none |
| `opfs.ts` | the folder name (27) and the lock name (55) | its own | `re-schools/src/media/output-store.ts` (below) |
| `output-integrity.ts` | none; needs `throwIfAborted` first | its own | none |
| `track-metadata.ts` | none | its own | none |

### Split

| File | The part that goes | What stays |
| --- | --- | --- |
| `pipeline.ts` | `settleLanes` (184), `CancelledError` (203), `throwIfAborted` (269), `keptRangeOnFrames` (279), none of which reads a setting. `lanes.test.ts` follows | the job, `runPipeline` (302), its closing, edition, preset and loudness settings (42-45) and `pipeline-edition.test.ts` |
| `ends-early.ts` | `declaredExtent` (96), `pictureMadeEndSeconds` (134), `madeSpanSeconds` (182), `shortfall` (216), `endedEarly` (237), with `ENDS_EARLY_MARGIN_SECONDS` and `KEPT_EDGE_TOLERANCE_SECONDS` as arguments (22, 23). `ends-early.test.ts` †, its cases on `analyseSourceAudio` and `formatClockTime` staying; `sub-block-sound.test.ts` stays and imports from both | `cardTellsMade` (199), about the Submission card |
| `preflight.ts` | `preflightVerdict` (95) and its types, with `ESTIMATE_BANDS` and `STORAGE_HEADROOM_MULTIPLE` as arguments (11; 97, 125, 127). `preflight.test.ts` † | `PreflightSummary` (140), with the preset and the card |
| `probe.ts` | `probeVideo` (67), `warmedUpTiming` (123), with the probe's length and warm-up as arguments (30, 31; 92, 128), and the codec string and keyframe interval, for `encoding.ts` (82). `probe.test.ts` † | `jobTimeEstimate` (163), `calibrationProbe` (233): the Finisher's stages, with `CODEC_PROBE`, `GAIN_SOLVE`, `AUDIO_STAGE_PASSES` and `MINIMUM_CREDIBLE_PROBE_FRAMES` (26, 33) |
| `save.ts` | `isSourceDestination` (73), `saveFile` (112), with `PICKER_CREATED_WITHIN_MS` and the picker's words as arguments (19; 130, 145). `save.test.ts` divides with the file, its case on the suggested name staying | `suggestedFileName` (213) |
| `branding.ts` | `BrandingRenderer` (67), `applyBoundaryFade` (107), `feedBrandingVideo` (382), `feedBrandingAudio` (425), under neutral names, with `BOUNDARY_FADE_MS` as an argument (51; 118). `branding-fade.test.ts` † | `closingTimeline` (179) and the loaders: the closings and editions, their settings (50, 52, 54) and `branding-timeline.test.ts` |

RE in Schools has a use for `branding.ts`'s part when it takes the animated closing (wish UVT-12.6). It saves by a plain download link today.

### Stay

| File | Why | Settings it reads | Tests |
| --- | --- | --- | --- |
| `audio-plan.ts` | The order and policy of the Finisher's sound treatment. Its parts are the shared files above | `GAP_SILENCE_BLOCK_SECONDS`, `LIMITER` (44) | `audio-plan.test.ts`, `audio-plan-bite.test.ts` |
| `title-card.ts` | Two University cards and their type sizes. RE in Schools' `re-schools/src/core/card-layout.ts` keeps other rules: it never shrinks type, and it honours typed line breaks. Sharing one would change a card | the 11 `CARD_*` settings (32) | `title-card.test.ts` |
| `title-card-frame.ts` | Draws those cards | `GAP_SILENCE_BLOCK_SECONDS`, `LONGEST_CLOSING_SECONDS`, `TITLE_CARD_SECONDS` (15-17) | `title-card-frame.test.ts` |

## Offline — `finisher/src/offline/`

All three go whole to shared/offline/. RE in Schools has none; Name Graphics needs them (VNG-9, wish UVT-6.13).

| File | Settings that become arguments | Tests |
| --- | --- | --- |
| `offline-cache.ts` | the cache's name (36); which files beside the bundle are kept, now the branding masters (61-81) | its own |
| `register.ts` | none | its own |
| `service-worker.ts` | the cache's name and the build id (47, 53); each tool keeps a small entry of its own that starts it | its own |

## Workers — `finisher/src/workers/`

| File | Goes | Settings or reason | Tests | RE in Schools |
| --- | --- | --- | --- | --- |
| `cancellation.ts` | shared/media/, whole | none | its own | it ends the whole worker instead |
| `retained.ts` | shared/media/, whole | `SAVE_LEASE_LIMIT_MS` (11; 71) | its own | none |
| `failure.ts` | **stays** | the Finisher's failure codes, the title card's and the student closing's among them (16-44); it reads no setting | its own | — |
| `job.worker.ts` | **stays** | the Finisher's job; it reads the presets, loudness, closing, edition and timing settings (21-31) | its own | — |
| `protocol.ts` | **stays** | the Finisher's messages; it reads types alone (13, 15) | none | — |

## What RE in Schools could take up

- **`encoder-delay.ts`: yes, but the two differ.** RE in Schools' probes at the job's own sample rate, goes by each piece's time and refuses a delay over 0.2 s. The Finisher's always probes at 48 kHz, counts frames, tells "no delay" from "not measured" and remembers the answer. The Finisher's bytes move first; which behaviour wins is then measured in a browser before RE in Schools switches, since either tool's sound could shift.
- **`output-store.ts`: only with more work.** RE in Schools falls back to memory where storage is missing, and keeps files in a flat folder the Finisher's sweep would not find.
- **The two helpers in `re-schools/src/workers/pipeline.ts`: small.**

## The ground these moves need

1. **A browser-free check for `shared/`.** Only the language files in `shared/core/` pass the root's core layer today. The other six (`diagnostics.ts`, `egress.ts`, `logger.ts`, `redact.ts`, `version.ts`, `shared/core/language/preference.ts`) name the browser, the console or a build constant. They keep their paths, since two tools import them. A new project checks core/audio/, core/media/ and the language files that pass, and nothing there may import the six, the logger included.
2. **Mediabunny stays out of `shared/core/`,** even by `import type`: its type packages declare the browser's names for the whole program, and the check would then pass code it should fail.
3. **`diagnostics.ts` (157, 190) and `egress.ts` (112-119) must compile in a worker,** or VH-250's step 18 cannot finish. `opfs.ts` (233, 327) has the opposite fault: it names worker-only file handles, and the Finisher's acceptance page imports it. It is mended as it moves, in UVT-34.
4. **Each tool's gate must run the new tests,** with its long time limit for the slow sound tests. The Finisher's runs shared/core/ only (`finisher/vite.config.ts`, line 321). Adding shared/media/ is the Finisher's own commit, in step 5; shared/offline/ in the offline switch. A parent commit may not touch it.
5. **The test helpers move with the first tests that need them:** `finisher/test/helpers/signals.ts` with UVT-32, the three file builders beside it with UVT-33. The Finisher's copies go, and its tests' imports change, in the step that follows.

## The moves, cut into items

Each is a parent item. Its commit adds the files; a VH-250 step then switches the Finisher and deletes its copies. The two land back to back, since nothing compares the copies in between.

| Item | What | Holds | Finisher step that switches |
| --- | --- | --- | --- |
| UVT-31 | The engine's ground | points 1 to 3 above, but for `opfs.ts` | none |
| UVT-32 | The sound | the 12 files of `audio/` that go, and `output-verification.ts` | 4 |
| UVT-33 | Reading and timing | `conform`, `framerate`, `source-timeline`, `kept-range`, `isobmff`, `matroska-cut`, `inspect`, `output-integrity`, `track-metadata`, `freeze`, `audio-frames`, `content-class`; the parts of `pipeline` and `ends-early`, whose `Shortfall` type (59) takes a file of its own in shared/core/media/ | 5 |
| UVT-34 | Encoding, storing and saving | `codec-probe`, `composite`, `encoder-delay`, `encoding`, `capability`, `opfs`, `retained`, `cancellation`, `keep-awake`, `watchdog`; the parts of `probe`, `preflight`, `save` and `branding` | 6 |
| UVT-35 | Offline | the three offline files | a step of its own, before VNG-9 takes it up (UVT-6.13) |

- **UVT-32 to UVT-35 may be built, but land only after the owner lands the signed wording (wish PLAN-20.4).** Until then the rules say code moves to `shared/` when a second tool needs it, and most of these files have one tool.
- UVT-31 follows UVT-25's stage 1: both edit `shared/tsconfig.json` and `eslint.boundaries.js`.
- UVT-32 and UVT-33 can be built side by side: no file is in both. UVT-34 needs both.
- The Finisher's switches go one at a time: each edits `pipeline.ts` or `job.worker.ts`.

### Before a protected sound file moves

- The owner's yes is PLAN-20's. The Finisher's rules still name the three files where they are now, and the wording that waits for the owner does not change that line. So UVT-32 first prepares the new line, in the root's rules and the Finisher's, for the owner to land.
- The same signals give identical numbers before and after.
- The EBU harness stays in `finisher/test/ebu3341/`: the same cases and tolerances, only its import lines changed. It runs on every later change there, as it does today.
- `truepeak.ts` cannot arrive byte for byte: it imports the Finisher's settings (16). Its clipping level becomes a required argument as it arrives, its only change, and the EBU harness is run on the shared file before it lands.

## VH-250's steps against this map

| Step | Now |
| --- | --- |
| 3 | The core project over src/config/ and src/audio/, but for `warnings.ts`, which reaches mediabunny through two types until step 5; branding's base, the encoder config and `__EDITION__` mended. `keep-awake.ts` and `watchdog.ts` stay put until UVT-34, so they move once |
| 4 | Switch to the shared sound |
| 5 | Switch to the shared reading and timing. `KeptSilence` (`audio-plan.ts:93`) takes a file of its own in the Finisher's core, so `warnings.ts` joins the core project |
| 6 | Switch to the shared encoding, storing and saving |
| 7 | What is the Finisher's own takes its place: src/core/, src/adapters/, and the interface's logic out of src/ui/ |
| 8 to 10 | As planned: the boundaries, the app and tests projects, Knip. Step 9 also narrows `title-card-frame.ts:124`, a worker-only name |
| 11 to 17 | The lint mends, over fewer files: those in `shared/` are mended there |
| 18 | The workers project, after UVT-31. The card's drawing (`title-card.ts:483-526`) must accept a worker's canvas |
| 19 | The close |

Steps 3 and 8 to 18 keep the repository's numbers. Steps 4 to 7 and 19 were never listed in the record and are proposed here; VH-250's item file takes the list at step 3.

## Checks a move must carry with it

- `finisher/test/readability.test.ts` (38-41) reads `inspect.ts`, `kept-range.ts` and `save.ts` for plain English, by path.
- `finisher/test/kept-identifiers.test.ts` (20) imports the storage folder's name from `opfs.ts`: it reads the Finisher's settings instead, the name unchanged.
- Test stand-ins name moved files as text: `finisher/src/media/audio-plan-bite.test.ts` (51, 77, 92) and `finisher/src/workers/job.worker.test.ts` (45, 58, 66). A stale one replaces nothing, and its test may still pass.
- Links in the Finisher's documents break as its files go: 29 over the three switches, none in another ledger.

## Context and sources

- [The decisions](../decisions.md): PLAN-20
- [The shared folder's rules](../../shared/README.md)
- [VH-250, the Finisher's reorganisation](../../finisher/project/items/VH-250.md)

## Notes

- 2026-12-24 — Settings listed by a script over every import and its uses; defaults one file relies on in another traced by hand (`analyse.ts`, `chain.ts`). The RE in Schools pairs were read whole by a Sonnet subagent, its encoder-delay, store and card findings checked at source; its other verdicts are its own.
- 2026-12-24 — Corrected after a second reader, in UVT-31's commit: four more tests marked †, `highpass`, `framerate`, `freeze` and `matroska-cut`, each the only check of a setting it reads through a default; and the cases of `ends-early` and `save` that cannot leave the Finisher.
- 2026-12-24 — Not tried: no file was moved and nothing was compiled in `shared/` but today's `shared/core/`, against the root's core layer.
