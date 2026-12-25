# Engineering — UoN Video Finisher

Rationale for the settled choices below lives in
[`docs/02-technical-rationale.md`](../docs/02-technical-rationale.md).
Do not re-open WebCodecs, Mediabunny, OPFS, the loudness targets, or the
resolution-preserving compression without new evidence.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Language | **TypeScript** (strict) | Mediabunny ships full types; the DSP carries numeric invariants that types catch cheaply; the `check` gate gets a real type check for free. |
| Build / dev server | **Vite** | First-class Web Worker bundling (`new Worker(new URL(...), { type: 'module' })`), static output, no config for what we need. |
| Tests | **Vitest** | Same toolchain as Vite. The EBU Tech 3341 harness is pure maths on `Float32Array` and runs in Node with no browser. |
| Video/audio codec | **WebCodecs** (`VideoDecoder`/`VideoEncoder`/`AudioDecoder`/`AudioEncoder`) | Browser built-in. Streams frame-by-frame, reaches hardware encoders, no GPL/patent exposure, no COOP/COEP headers. |
| Container demux/mux | **Mediabunny** 1.55.x, MPL-2.0 | The media pipeline's only runtime dependency (Dependency policy). WebCodecs handles codecs but not containers. Zero runtime deps of its own (`@types/*` only). |
| Loudness DSP | **Bespoke TypeScript** in a Web Worker | No filter graph exists in a WebCodecs architecture, and a wasm audio build would reintroduce the licensing question for no gain. |
| Working storage | **OPFS**, written through Mediabunny's `StreamTarget` | `StreamTarget` takes a `WritableStream<{type,data,position}>` — positioned, seekable writes with backpressure that propagates back and throttles the encoders. An OPFS file handle's `createWritable()` produces exactly that shape, so no bespoke target is needed. |
| Save to disk | **File System Access API**, blob download fallback | Lets a multi-GB result stream straight to the user's chosen location. |
| UI | **React + Carbon React** (VH-251; vanilla TS until then) | Carbon productive design through Carbon React, by the Carbon rule in the root brief's Constraints. See `UI-STANDARDS.md`. |

No framework but React and no CSS library but Carbon React's styles,
which the rebuild brings in (Dependency policy; the root brief's Carbon
rule); no polyfills. If the
browser cannot do it natively, the browser is not supported (spec §10)
and says so plainly.

## The shape of a job

The single most important structural fact: **the whole job runs in one
Web Worker.** The main thread renders UI and nothing else. A one-hour
encode that stutters the UI is indistinguishable from a hung tab, and
spec §7.5 requires the page stay responsive throughout.

The second most important: **audio is inherently two-pass, video is
one-pass.** The single linear gain in spec §5.2 step 5 cannot be known
until integrated loudness over the *whole* file has been measured. So:

```text
Pass 1  decode audio only ──▶ K-weighting ──▶ integrated / short-term / LRA / true peak
        (fast — audio-only decode of an hour takes seconds)
                                        │
                                        ▼
                            measurements + warnings + the gain figure
                                        │
Pass 2  decode video ─▶ conform (CFR, scale) ─▶ VideoEncoder ─┐
        decode audio ─▶ chain (§5.2 steps 2–6) ─▶ AudioEncoder┤─▶ Mediabunny Output ─▶ OPFS
        branding ────▶ re-encode to match, audio bed UNPROCESSED ┘
```

The third: **loudness is measured on source content only, never on the
concatenated timeline** (spec §4.4). The branding audio bed is mastered at
target and bypasses the chain entirely. Architecturally the audio path has
two lanes that meet only at the muxer.

## Project structure

```text
src/
  main.ts                  entry — the whole UI, worker client, job lifecycle
  adapters/                the browser, Mediabunny and the worker (VH-250 step 7)
    job.worker.ts          the whole job
    protocol.ts            typed messages across the boundary
    pipeline.ts            pass 1 / pass 2 orchestration, both feed lanes
    audio-plan.ts          the gain solve and the content audio processor
    probe.ts               the 3-second calibration
    branding.ts            variant selection and fetch
    title-card-frame.ts    the card's picture for the job, in the worker's own fonts
    title-card-draw.ts     draws a fitted card on a page's canvas or a worker's
    save.ts                the finished file's name and what the file picker is told
    page-language-preference.ts   the page's language, remembered under the University's shared key
    branding-base.ts       resolves the branding URL against the page for the worker
    branding-error.ts      keeps the Finisher's words for two drawing errors
    source-file.ts         the shared reader with the Finisher's formats, rates, limits and words
  config/                  ALL tuneable values. No magic numbers elsewhere.
    edition-define.d.ts    declares the edition Vite sets at build time
    presets.ts             the two output presets, output shape and encoder settings (§6.1, §6.2)
    audio.ts               loudness targets + every chain constant (§5.1, §5.2)
    branding.ts            durations (D2), closing defaults, controls -> job mapping (§4.2)
    job-store.ts           the names a browser files a job's scratch and its lock under
    thresholds.ts          pre-flight bands (§7.3), probe length, worker limits, the reading and freeze settings
    unreadable-file.ts     the English a file that cannot be read is logged with
    video-kind.ts          Staff video or Student submission, and a submission's closing rule (VH-131)
  core/                    decisions on plain values; no browser name (tsconfig.core.json). The
                           logger, diagnostics, redact, egress and version are
                           in the repository's ../shared/core/ since UVT-2
    title-card.ts          both title cards' text and fit, staff and Submission, its text measure injected (VH-127, VH-128)
    title-card-request.ts  the card as a job is asked for it
    title-card-job.ts      the card in the job: the worker's own fit, its frames, its silence
    closing-timeline.ts    where the closing sits on the output's timeline
    job-time.ts            the job's time estimate, from what the probe measured
    preflight-summary.ts   the pre-flight summary type
    pipeline-stage.ts      the named stages of a job
    kept-silence.ts        when the part kept holds too little sound, and what a pass then gives
    ends-early.ts          a Submission card's running time against the length made
    failure.ts             why a job failed, by name
    clock-time.ts          a length as a clock shows it
    interface/             what the page says and decides, drawn by ui/ or main.ts
      source-panel.ts      what the file is, and what cannot be carried over
      preflight-panel.ts   the verdict, in plain language
      warning-text.ts      one sentence per warning code
      system-check.ts      the System check summary line
      closing-choice.ts    the closing controls' result line and disabled reasons
      video-kind.ts        the switch's remembered side and the line beneath it
      video-language.ts    the video's text language and its words marked in it (VH-132)
      title-card-step.ts   Step 3's cards: limits in columns, the date filled, the box per side, Submission's checks, the request (VH-127, VH-128)
      trim.ts, progress.ts, result-summary.ts, save-text.ts, failure-text.ts, announce.ts, feedback.ts
      accessibility-statement.ts   the fragment that opens the statement, its messages cut around their links
      format.ts            durations, sizes, rates
      store.ts             what a remembered choice asks of a browser's store
  i18n/                    English, the register's tables for the other languages, and the current one
  audio/
    truepeak.ts            supplies the Finisher's clipping level to the shared detector
    analyse.ts             supplies the same level to the shared analyser
    warnings.ts            the §5.4 rows, plus what production cost the user
    *.test.ts              the Finisher's settings, warning rules and §13 recordings
  ui/                      what drives the page; the words are core/interface/'s
    source-panel.ts, preflight-panel.ts, warning-text.ts, accessibility-statement.ts, video-language.ts   draw their namesakes
    notification.ts        the one inline notification
    bind.ts                writes the current language's words into the static page
    brand-assets.ts        installs the logo and heading font where their files exist
    toggletip.ts, drop-zone.ts, height-hold.ts, reveal-status.ts, …   focus, scroll and pointer helpers
  acceptance/              the §13 harness. Dev-only; not built.
  spike/                   maintainer probes. Dev-only; not built.
  styles/
    app.css                the page's rules. The University's tokens.css is in
                           ../shared/brand/uon/ since VH-260, Carbon's
                           tokens.carbon.css in ../shared/styles/ since UVT-2
  assets/                  a note only: the logo and Lora are in ../shared/brand/uon/
test/
  ebu3341/                 signal synthesis + published expected values
../shared/core/
  audio/
    kweighting.ts          BS.1770-4 pre-filter + RLB biquads
    biquad.ts              the second-order section both filters are built from
    loudness.ts            gated integrated, short-term, LRA
    truepeak.ts            4x oversampled true peak, drained at end of stream
    analyse.ts             loudness + true peak over one traversal
    decode-damage.ts       silence damaged blocks and their neighbours
    highpass.ts            rumble filter
    macrolevel.ts          conditional envelope, smoothing, slew, pause freeze
    compressor.ts          compression with a soft knee
    limiter.ts             look-ahead limiter with the job's working ceiling
    chain.ts               the ordered chain, assembled
    gain-solve.ts          §5.2 step 5's gain, solved against the chain that limits
    test/signals.ts        signal generators shared with the Finisher's tests
  media/
    output-verification.ts the §13 criterion 2 postcondition and peak rescue trim
    capability-report.ts   the device and encoder report types
    preflight.ts           the §7.3 verdict, pure
    framerate.ts           the rate a job conforms to, its cost, and each frame's time
    conform.ts             scale-to-fit and the pad rectangle
    kept-range.ts          the part kept: its limits, refusals and slicing
    source-timeline.ts     where content starts and ends across both tracks
    shortfall.ts, source-report.ts, content-class.ts, unreadable-file.ts   shapes the core may name
../shared/media/           reading, encoding, storing and saving (VH-250 steps 5 and 6)
  capability.ts            WebCodecs, encoder support and OPFS quota
  device-class.ts          detects the device class on the page
  encoding.ts              the encoder configs Mediabunny is given
  encoder-delay.ts         measures the AAC delay the pipeline compensates for
  codec-probe.ts           what the AAC encode costs in loudness and true peak
  probe.ts                 video throughput after warm-up
  clips.ts                 clip rendering, boundary fades and both feed lanes
  composite.ts             the build over picture, for the overlay modes
  opfs.ts                  job-scoped working store, Web Locks, orphan sweep
  retained.ts              finished results, and the leases that keep a save from being deleted
  cancellation.ts          the registry that makes a request cancellable
  save.ts                  File System Access API, blob fallback, source guard
  keep-awake.ts            screen wake lock + the unload-warning rule (§7.5)
  watchdog.ts              silence-based timeouts for worker requests
  abort.ts                 the one `CancelledError`, which a job's cancel is told by
  inspect.ts               Mediabunny demux → SourceReport and VFR verdict, on the PRIMARY tracks
  isobmff.ts               handler-type scan for the tracks Mediabunny cannot see
  matroska-cut.ts          a Matroska or WebM file cut short
  ends-early.ts            a track that stops before its index says
  kept-range-frames.ts     the part kept, set on frame edges
  content-class.ts         slides or camera, from spread windows, for the smaller output
  freeze.ts                picks the held final frame for `over-freeze`
  lanes.ts, audio-frames.ts, track-metadata.ts, output-integrity.ts
  test-helpers/            in-memory media builders
samples/                   YOUR real recordings. Gitignored. Never committed.
```

Since VH-250 step 7, `tsconfig.core.json` checks `src/config/`,
`src/audio/`, `src/core/` and `src/i18n/` with ES libraries alone.
`test/core-project.test.ts` fails when a browser's name enters one of them, or the
core reads anything from a package.

Since step 9, `tsconfig.app.json` checks `src/` without its tests, where a
worker's or Node's name fails, and `tsconfig.test.json` checks the tests.
`test/typescript-projects.test.ts` fails when either leaves out a file. The
folder project, `tsconfig.json`, serves ESLint and editors, and checks the
three worker entries until step 18.

Since step 8, `npm run boundaries` holds each area of `src/` to the imports
`.dependency-cruiser.cjs` lists for it; Mediabunny is the adapters' alone.
`test/boundaries.test.ts` proves each rule by a fault.

Since step 10, `npm run deadcode` fails on a file, an export or a dependency
nothing uses, but for an entry's own exports and `../shared/` (wish VH-250.10). A new spike page, worker or script run by hand is added to
`knip.json`'s entries; an export only a script loads by name carries `@public`
and says which.

## Key modules

| Module | Responsibility |
| --- | --- |
| [`../shared/media/inspect.ts`](../../shared/media/inspect.ts) | Called through `adapters/source-file.ts`. Turn a `File` into a `SourceReport`: resolution, duration, codecs, rotation, audio presence, and a VFR verdict from `computeFrameRateMetrics()`. |
| [`../shared/media/capability.ts`](../../shared/media/capability.ts), [`device-class.ts`](../../shared/media/device-class.ts), [`preflight.ts`](../../shared/core/media/preflight.ts) | Can this device do this job? Check the exact target config with `checkEncodeSupport()`, compare `navigator.storage.estimate()` with 2.5x the projected output and take account of the device class. |
| `adapters/probe.ts`, [`../shared/media/probe.ts`](../../shared/media/probe.ts) | Decode+encode 3 s of the *actual* file, measure throughput from after its first sixth of frames so the encoder's start-up is not extrapolated (VH-116), extrapolate. Turns spec §7.3's thresholds from guesses into measurements. The audio stages are priced from pre-flight's own timed analysis pass instead (VH-100). |
| [`../shared/core/media/framerate.ts`](../../shared/core/media/framerate.ts), [`conform.ts`](../../shared/core/media/conform.ts) | The timing maths: CFR timestamps at the rounded source rate. The geometry: scale-to-fit, pad rectangle. Pure functions, heavily unit-tested. |
| [`../shared/media/opfs.ts`](../../shared/media/opfs.ts) | The working store: a job-scoped OPFS directory, `createWritable()` handles wrapped for `StreamTarget`, and the orphan sweep at app start. Output lands in OPFS first and is copied to the user's destination only on success — writing straight to their chosen file would leave a partial on cancel, breaking spec §13 criterion 8. |
| [`../shared/core/audio/loudness.ts`](../../shared/core/audio/loudness.ts) | The BS.1770-4 meter validated by `test/ebu3341/`. |
| [`../shared/core/audio/chain.ts`](../../shared/core/audio/chain.ts) | Applies steps 2–6 to a stream of planar blocks. `audioChainSettings` in `src/config/audio.ts` supplies the same filter, compressor and limiter to planning and encoding. |
| `adapters/branding.ts`, [`../shared/media/clips.ts`](../../shared/media/clips.ts) | The Finisher picks the master variant nearest the output frame rate and resolution class, fetches it and sets the closing timeline. The shared code applies the boundary fades. |
| `adapters/save.ts`, [`../shared/media/save.ts`](../../shared/media/save.ts) | The Finisher names the file and gives the picker its words. The shared code streams the result to the user's chosen location, and refuses a destination that IS the source (VH-56). |
| [`../shared/core/audio/gain-solve.ts`](../../shared/core/audio/gain-solve.ts) | Solves spec §5.2 step 5's gain against the chain that limits, over an injected measurement, so the harness and the product cannot diverge (VH-50). |
| [`../shared/core/media/output-verification.ts`](../../shared/core/media/output-verification.ts) | Checks decoded sound against `OUTPUT_AUDIO_TARGET`. On a peak rescue only the loudness tolerance widens (VH-255). |
| [`../shared/media/cancellation.ts`](../../shared/media/cancellation.ts) | The registry that makes a request cancellable from before its first await (VH-57). |
| `adapters/job.worker.ts` | Owns the job lifecycle: pass 1, pass 2, progress reporting, cancellation, OPFS cleanup. |

## Communication patterns

- **Across the worker boundary** — a typed request/response + progress-event
  protocol in `adapters/protocol.ts`. The main thread sends `inspect`,
  `preflight`, `process`, `cancel`, `discard`, `lease` and `egress`, and
  receives `inspected`, `preflighted`, `stage`, `processed`, `cancelled`,
  `discarded`, `failed` and `uncaught`. Cancellation is an `AbortController`
  registered before the handler's first await (`../shared/media/cancellation.ts`) and
  reached by a `cancel` message. No shared mutable state; transfer
  `ArrayBuffer`s, never copy.
- **Within the worker** — direct imports and plain function composition.
  The pipeline is a pipeline; it does not need an event bus.
- **Within the main thread** — `main.ts` holds the state directly: a
  selection epoch, the in-flight flags, and the retained result. There is no
  store and no bus, and adding either is a decision rather than a default —
  the surface is one screen with one job on it.

Exception worth naming: the progress path is deliberately one-way and
lossy. Dropping a progress frame is fine; dropping a `warning` or `error`
is not, so those are acknowledged.

## Dependency policy

**Direct runtime dependencies: `mediabunny` for the media pipeline; `react`,
`react-dom` and `@carbon/react` for the interface** (spec §3.1, rationale
§7; the parent's UVT-7 under PLAN-11). That is the whole list of direct
runtime dependencies, authorised by appearing here; the packages they bring
come with them. Adding any other direct runtime dependency stops and asks —
do not install.

Dev dependencies (`vite`, `vitest`, `typescript`, lint/format, the
markdownlint pair) are tooling, ship nothing to the user, and do not count
against that rule — but keep the set small and boring.

Licence floor: MPL-2.0 or more permissive. No GPL component ships, ever —
avoiding that exposure is one of the reasons this architecture exists.

## Configuration strategy

Every tuneable value lives in `src/config/`. Nothing in `core/`, `adapters/`, `audio/`
or `ui/` may hard-code a threshold, target, duration, bitrate or colour.
This is not tidiness — it is how the four open decisions stay cheap:

| Open decision | Where it lands | Cost to answer |
| --- | --- | --- |
| D1 brand colour | `../shared/brand/uon/tokens.css`, one custom property | One line there, with its digest and a parent decision (UVT-27) |
| D2 branding durations | `config/branding.ts` | One line each |
| D3 boundary treatment | `config/audio.ts` (fade length) + `../shared/media/clips.ts` (applies it) | One constant |
| D8 published limits | `config/thresholds.ts` | Three numbers |

Design tokens follow `UI-STANDARDS.md`: two systems side by side, never
collapsed into one. The brand file owns colour and typeface, including the
values of the colour roles; the Carbon file owns shape and status colour.

## Dev workflow

| Action | Command | Result |
| --- | --- | --- |
| Install | `npm install` | |
| Dev | `npm run dev` | <http://localhost:5173> |
| Build | `npm run build` | static files in `dist/` |
| Preview build | `npm run preview` | <http://localhost:4173> |
| Test | `npm test` | Vitest |
| Quality gate | `npm run check` | non-mutating: types, lint, tests, build, docs |

Full detail — runtime lifecycle, diagnostics, the gate's contents, version
identity, security baseline — is in `DEV-INFRASTRUCTURE.md`.

## Known constraints in the dependency

Verified against Mediabunny 1.55.2, not assumed:

- **Subtitle tracks are invisible, not merely unreadable.** Verified by
  round-trip: an MP4 written by Mediabunny *with* a WebVTT subtitle track
  reads back as `getTracks().length === 0`. `Input` exposes only
  `getTracks`, `getVideoTracks`, `getAudioTracks` and the two
  `getPrimary*` variants — there is no subtitle getter at all.
  **Consequence:** detecting an embedded subtitle or chapter track needs
  our own minimal ISOBMFF scan — walk `moov` → `trak` → `mdia` → `hdlr`
  and read the handler type (`sbtl` / `subt` / `text`), plus `tref`/`chap`
  for chapters. Handler types only; no sample parsing. That scan lives in
  `../shared/media/isobmff.ts` and is the whole of VH-9's detection half.
- **Subtitle writing works**, and the app no longer uses it (VH-86 withdrew
  the caption file field). `addSubtitleTrack` +
  `TextSubtitleSource('webvtt')`; `Mp4OutputFormat.getSupportedSubtitleCodecs()`
  returns `['webvtt']`. Verified by writing a valid subtitle-bearing MP4.
- **Metadata tags round-trip.** `Input.getMetadataTags()` /
  `Output.setMetadataTags()` both exist.
- **Metadata tags read and write** across MP4/QuickTime, so file-level
  metadata carry-through is available.
- **Chapters have no documented support** either direction.
- **`fastStart` must always be set explicitly.** The type is
  `false | 'in-memory' | 'reserve' | 'fragmented'`, and the docs state
  that when it is *not defined* Mediabunny picks `false` **or
  `'in-memory'`** automatically from the target type. `'in-memory'` holds
  every chunk until finalize — the exact ceiling this architecture exists
  to escape — so leaving the field undefined is a latent multi-gigabyte
  bug. Always name the value. `false` puts the moov at the end (fine for
  destinations that re-encode); `'reserve'` places it at the front with
  bounded memory but needs `maximumPacketCount` up front, which CFR
  conform makes computable.

## Carried from the canon AGENTS.md

The sections below were rules of the canon contract at 029ae1e; v3 keeps
them here as architecture, routed by the rules file's By-task table for
every code change, verbatim.

### Core data model

Four objects carry the job. They are plain data, created once and passed
down — never mutated in place by a consumer.

| Object | Created by | Holds |
| --- | --- | --- |
| `SourceReport` | `../shared/media/inspect.ts` | What the file *is*: dimensions, rotation, duration, average frame rate, VFR verdict, codecs, audio presence, non-A/V track counts. |
| `Capability` | `../shared/media/capability.ts`, `../shared/media/device-class.ts` + `adapters/probe.ts` | What this *device* can do: encode support for the exact target config, OPFS headroom, device class, measured throughput, time estimate. |
| `AudioAnalysis` | `../shared/core/audio/analyse.ts` | Adds true peak and clipping to the meter's `LoudnessReport`. Source analysis covers **only the kept content**. |
| `JobSpec` | the UI | What the user asked for: preset, opening on/off, closing on/off and the closing's mode, style and colour, and the kept range when the ends are trimmed — plus the picture class pre-flight measured, handed back so the job is encoded as its verdict said. The only object that crosses into the worker as a command. |

Forbidden: a single mutable "job state" blob that every module writes
into. The stages are a pipeline, and each stage's output is the next
stage's input.

### Subsystem: the loudness meter

Implements ITU-R BS.1770-4. K-weighting is a two-stage biquad (a shelving
pre-filter then an RLB high-pass), followed by mean-square blocks with
absolute and relative gating. Short-term loudness uses a 3 s window; LRA
comes from the 10th–95th percentile of the gated short-term distribution.
True peak is 4x oversampled.

The design contract: **every function is pure, operates on
`Float32Array`, and needs no browser API.** That is what lets the whole
meter be validated in Node against synthesised EBU Tech 3341 signals. Do
not introduce a dependency on `AudioContext`, `WebCodecs`, or the DOM
in `../shared/core/audio/` or the Finisher's meter wrappers.

### Subsystem: the media pipeline

Two passes, and the reason is structural rather than stylistic: the single
linear gain in spec §5.2 step 5 cannot be known until integrated loudness
over the whole file has been measured.

1. **Pass 1** — decode audio only, measure, derive warnings and the gain.
2. **Pass 2** — decode video and audio, conform to CFR, run the audio
   chain with the known gain, encode both, mux to OPFS.

Branding is a third lane that joins at the muxer: re-encoded to match the
content's settings, with its audio bed passed through untouched.

The design contract: **the pipeline never holds more than a bounded window
of frames.** Backpressure is respected; if a stage cannot keep up, the
stage before it waits.

### Communication pattern

No global event bus. Three surfaces, each with its own rule:

- **Worker boundary** — a typed message protocol in
  `src/adapters/protocol.ts`. Main thread sends `start` and `cancel`; the
  worker emits `stage`, `progress`, `warning`, `done`, `error`. Progress
  is fire-and-forget and may be dropped; `warning` and `error` are
  acknowledged and must not be.
- **Inside the worker** — direct imports and function composition. A
  pipeline does not need pub-sub.
- **Main thread** — an observable store (`core/store.ts`) for app state,
  and a small typed emitter (`core/bus.ts`) for cross-cutting notices.
  Views subscribe to the store; they never call into each other.

### OPFS working-store checklist

OPFS is scratch space, not a database — but it outlives a reload, so it
needs discipline. Every job that writes to it must:

1. Write under a single job-scoped directory named for the job id **and a
   per-tab session prefix**. OPFS is ORIGIN-scoped: without the prefix two
   tabs both open `job-1` and write into the same directory (VH-35).
2. Register cleanup on **all** exit paths: success, error, and cancel.
3. Close every writable stream (or sync access handle) before removing
   its file — an open handle blocks deletion, including on the cancel
   path, which is where it will actually bite.
4. Sweep orphaned job directories at app start. A crashed or force-closed
   tab leaves data behind, and the user's disk is not ours to fill.
5. **Hold a Web Lock on the directory for as long as the job needs it, and
   sweep only what is unlocked.** The sweep runs at boot, when it can see
   every tab's directories and knows none of their job ids — so a name is
   not evidence of anything. Locks are origin-scoped and the browser
   releases them when a tab dies, which is exactly the case the sweep
   exists for. Uncertainty keeps the directory: leaked scratch costs disk,
   a wrong deletion costs the user their output.
6. Remove orphans **one at a time, failing independently.** A directory
   that cannot be deleted must not abandon the ones after it.
7. Never write user media anywhere else — not `localStorage`, not
   IndexedDB, not a cache.
