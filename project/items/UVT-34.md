# UVT-34 — Encoding, storing and saving: the Finisher's encoders, browser store and save in shared/

## Intent

Trying the encoders, storing a large output and saving it are the same
job in every tool that makes a video. That code gets one home.

## Acceptance criteria

- The files and parts the map gives this item are in shared/media/, under neutral names.
- Every setting the map names is a required argument, with no default in `shared/`.
- The general test cases move with the files, on values of their own; the cases that prove the Finisher's numbers stay in the Finisher.
- The names a browser already files things under are passed in, unchanged.
- `finisher/src/media/opfs.ts` compiles for a page and for a worker once it has moved.
- It lands after the owner lands the signed wording (on `main` since 2026-12-24), back to back with the Finisher's switch, VH-250's step 6.

## Now

Updated: 2026-12-24

Next step: None.

Open question: None.

## What VH-250's step 6 passes

Each value is from `finisher/src/config/` but for the picker's words, which are
the page's language's, and the store's two names and the delay probe's six
numbers, which are fixed in the old files.

| Shared file | What the Finisher passes |
| --- | --- |
| `encoding.ts` | to `videoEncodingConfigFor`, `videoEncoderConfigFor(shape).codec` and `KEYFRAME_INTERVAL_SECONDS`; to `audioEncodingConfigFor`, the preset, then the channel count and `OUTPUT_SAMPLE_RATE` |
| `codec-probe.ts` | `CODEC_PROBE` as `settings`, `WARNING_THRESHOLDS.clippingDbtp`; to `limiterCeilingFor`, `LIMITER.ceilingDbtp`, `TRUE_PEAK_CEILING_DBTP`, `ENCODE_TRUE_PEAK_HEADROOM_DB` and `CODEC_PROBE`'s margin and maximum |
| `encoder-delay.ts` | 48,000 Hz, 0.5 s, the impulse at 0.2 s for 0.005 s at 0.9, found above 0.4: six numbers for a new config object |
| `probe.ts` | `CALIBRATION_PROBE_SECONDS` and the video settings above; to `warmedUpTiming`, `CALIBRATION_PROBE_WARM_UP_FRACTION` |
| `shared/core/media/preflight.ts` | `STORAGE_HEADROOM_MULTIPLE`, `ESTIMATE_BANDS` |
| `clips.ts` | `BOUNDARY_FADE_MS` as `fadeMs`, to `applyBoundaryFade` and in `feedClipAudio`'s fades |
| `opfs.ts` | the root directory `uon-video-helper-jobs` and the lock prefix `opfs-job:`, to `open` and `sweepOrphanedJobs` |
| `retained.ts` | `SAVE_LEASE_LIMIT_MS` |
| `save.ts` | `t().save.pickerDescription`, read when Save is pressed, and `PICKER_CREATED_WITHIN_MS`, before the source |

`BrandingRenderer` is `ClipRenderer`, `feedBrandingVideo` and
`feedBrandingAudio` are `feedClipVideo` and `feedClipAudio`,
`BrandingCompositor` is `OverlayCompositor`. `detectDeviceClass` is in
`device-class.ts`; the report types are in
`shared/core/media/capability-report.ts`.
`capability.ts`, `cancellation.ts`, `keep-awake.ts` and `watchdog.ts` take no
new settings.

The Finisher keeps `jobTimeEstimate` and `calibrationProbe`,
`PreflightSummary`, `suggestedFileName`, and in `branding.ts` which clip, its
loading and its timeline.

## What VH-250's step 6 keeps in the Finisher's tests

| Test file | Stays | What it holds |
| --- | --- | --- |
| `encoding.test.ts` | whole | the codec string for each shape, on the `best` preset |
| `codec-probe.test.ts` | the budget cases of `planProbeWindows`; "routes a planned hour exactly to the budget"; `limiterCeilingFor`, whole | 5 s by 48 windows; CULT1027's refusal; the ceilings |
| `preflight.test.ts` | the 2.5 times cases, the 20-minute and one-hour cases | the bands and the multiple |
| `probe.test.ts` | `jobTimeEstimate`, whole; "starts the clock after", "skips the same share", "fewer than six frames" | the estimate; the sixth |
| `branding-fade.test.ts` | "ramps in" and "ramps out" | 100 ms |
| `save.test.ts` | `suggestedFileName`, whole; the day-old empty file | the names; 10 s |
| `retained.test.ts` | the lease that expires | 600,000 ms |

Two of those numbers are held only loosely today, so step 6 adds a case at each
exact edge: an estimate of 3,600 seconds and just over, and an empty file
written just under and just over 10 seconds before it was picked.

- `finisher/test/kept-identifiers.test.ts` reads `ROOT_DIRECTORY` from `opfs.ts`, so it must read the name's new home; the lock prefix has no test today, and step 6 adds one.
- `finisher/test/readability.test.ts` lists `finisher/src/media/save.ts`: it follows `suggestedFileName`.
- `job.worker.test.ts` replaces the store and `audio-plan-bite.test.ts` the codec probe, each by path: each stand-in names the new one.

## Context and sources

- [The engine's map](UVT-29.md): each file's settings, tests and place
- [The decisions](../decisions.md): UVT-29, PLAN-20
- [The shared folder's rules](../../shared/README.md)

## Notes

- 2026-12-24 — Filed by UVT-29, with its ID from the sprint's lead.
- 2026-12-24 — `encoder-delay.ts`, `capability.ts` and `device-class.ts` had no test in the Finisher; they have some here. A stand-in for Mediabunny's encoder, `shared/media/test-helpers/fake-encoder.ts`, lets the two probes and the timing run in Node.
- 2026-12-24 — The pre-flight verdict and the report types are in `shared/core/media/`, not `shared/media/` as the first criterion says, because VH-250's step 7 needs them where the Finisher's core can read them; the sprint's lead agreed, and the owner reviews it as assumption UVT-34.A1.
- 2026-12-24 — Closed with VH-250's step 6, in two landings: 6a (e568c18e) for the encoding, 6b (6519d1f9) for the storing and saving. The Finisher's copies are gone, and each setting and name it passes was changed in turn and made a Finisher test fail. In the page's site and Xerte builds the videos match the old code's byte for byte but for messages that carry no picture, and the old and new releases clear and respect each other's stored jobs. VH-250's Notes hold the figures.
