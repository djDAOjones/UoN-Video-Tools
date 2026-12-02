# VNG-3 — The output spike: the transparent video Clipchamp keeps, at 4K and HD, its size and time measured, and the PNG

## Intent

The brief promises a transparent video to lay over other video in
Clipchamp, native at 3840 × 2160 with a 1920 × 1080 option, or a still
PNG, as small and as cheap to make as the format allows; nobody has yet
shown which transparent format Clipchamp keeps, nor what one costs to
make in the browser. VNG-5's form and VNG-6's save build on the answer.
This item makes a short transparent test graphic in Chrome with
WebCodecs and mediabunny, in the video candidates the criteria list,
at both sizes, and as PNG; measures each file's size and
the time to make it; proves the transparency survives a decode; and has
the owner try the files in Clipchamp. Its decision names the format.

## Acceptance criteria

- mediabunny is declared in `package.json`'s dependencies with the root's specifier, `^1.55.2`, the one install's (the rules' runtime line, by this item's decision); no other dependency changes.
- The output's numbers live in `src/config/output.ts`: the two sizes, the frame rate, the test graphic's length, timeline, geometry and colours, the places the checks read and their tolerances, the candidates and the runs per measurement.
- The test graphic's timeline is a pure function of time and the timeline's numbers, passed in, in `src/core/test-graphic.ts`, tested in Vitest: no clock, no DOM.
- A dev-only spike page, `spike/output.html` with `src/spike/output.ts`, draws a neutral test graphic on an `OffscreenCanvas` (a transparent ground; an opaque accent block with a translucent bar beside it, not under it, the bar's trailing edge soft, sliding in; opaque text naming the file's own format and size, so the owner can tell the files apart in Clipchamp; all of it fading out) and saves it at 3840 × 2160 and 1920 × 1080: with mediabunny, its alpha kept, as WebM in VP9, VP8 and AV1 and as Matroska (`.mkv`) in VP9, H.264 and HEVC; and as PNG by the canvas's own `convertToBlob`. VP8 and AV1 in Matroska are not made: they differ from their WebM files only in the container, whose effect VP9 in both containers shows. The page is no input of the build: inspected once at step 2's commit, every pack's build holding no spike file and no mediabunny, the evidence in the Notes.
- Each file is checked by decoding it back in the same browser, and a file that fails is refused as a local failure, recorded with its reason, and not sent to the owner: a video's track says it can be transparent, its size and packet count are right, and, read with its alpha through mediabunny with the decoder hint `prefer-software` (`no-preference` only where that read fails, the record naming the hint and the failure), the held frame's ground reads clear, the bar's body reads its alpha, the accent reads opaque, and a frame halfway through the fade reads the bar and the accent at half their alpha, each within a stated tolerance; a PNG reads the held frame's places the same, at its size. The held frame read with `no-preference`, as a page taking WebCodecs' default gets it, is recorded beside it; a hint names no decoder, so the record says which decoder ran only where the run shows it. Where `ffprobe` is on the machine, each video's codec, size, packet count and Matroska alpha flag are read too.
- `npm run spike:output -- <folder>` (`scripts/spike-output.mjs`) serves the page from Vite's dev server, opens it in the machine's Chrome (Playwright's Chromium only when Chrome is absent, the record naming which), makes every candidate the configured number of times, and writes the files of the last run, `measurements.json` and `measurements.md`: each file's size in bytes, each run's time and their median, the browser and its version, the machine, and how the time was measured (a video from creating mediabunny's output, before its first frame is drawn, to the finished file in memory; a PNG from its draw to the file in memory; page load and the check excluded), what a person waits for. Where ffmpeg is on the machine it also makes two reference files at 1920 × 1080 from VP9 WebM files the page labels for them, ProRes 4444 in MOV and libvpx's VP9 in WebM, and checks each finished file's places by ffmpeg's decode; they are the owner's comparison only, never the browser's output. The figures are this machine's alone.
- The measurements, the local failures and the owner's Clipchamp answer are recorded in this file's Notes and the decision; the files, `owner-check.md` and the answer form are in the writer's lane, not the repository.
- After the owner's answer, recorded by file name: where Clipchamp keeps one of the browser's video formats transparent over footage at both 3840 × 2160 and 1920 × 1080, the decision names that format, its encoder and settings, which VNG-6 builds on, and the PNG's result beside it, and VNG-3 closes; until that answer, or where no video format is kept at both sizes, VNG-3 stays open as a `[!]` line with the tested results and the alternatives and their costs (VP8 and AV1 in Matroska among them), waiting for the owner's direction.
- The spike orchestrates its encoders from the page's main thread (mediabunny starts its own worker for the alpha split): an exception to the house conventions' "no encoding on the main thread" for this dev-only page, recorded in the plan's decision; VNG-6's encoder runs in a worker, and the workers project joins with the first worker file Name Graphics writes (wish VNG-14.5).
- No test deleted or skipped; `npm run check` green here and at the root; `node tools/check.mjs` 0 failures; each step's Checked line; the digest rules applied named at close (house-conventions, app-opinion, jsdoc).

## Now

Updated: 2026-12-02

Next step: Codex reviews the plan; then step 2, the spike page, its runner and the measurements.

Open question: None until the owner's Clipchamp check (step 3).

## Context and sources

- [The brief](../brief.md)
- [The rules](../rules.md)
- [The app opinion](../digests/app-opinion.md)
- [mediabunny's alpha encoder](../../../node_modules/mediabunny/src/media-source.ts)
- [The house conventions](../digests/house-conventions.md)
- [The Finisher's alpha spike, the pattern](../../../finisher/src/spike/alpha.ts)
- [The root's package](../../../package.json)

## Notes

- 2026-12-02 — Raised by the plan, under the owner's standing word "keep starting writers until task complete, then move onto the next task!" (2026-12-01, through the orchestrator's brief) and PLAN-16's order. Probed on this machine before the plan (Chrome 158 and Playwright's Chromium 141, Apple M1 Max): WebCodecs' `isConfigSupported` refuses `alpha: 'keep'` for every codec at both sizes, hardware or software, and accepts VP9, VP8 and AV1 in software and H.264 and HEVC in hardware without it. mediabunny keeps alpha by a second encoder whose frames carry the alpha plane, written as Matroska's block additions with the track's AlphaMode set, in WebM and in Matroska alike. An MP4 or MOV carries alpha in mediabunny only as ProRes 4444, which no browser encodes and no installed package does; so the native probe rules out nothing that mediabunny's separate alpha stream can carry: WebM takes VP9, VP8 and AV1, and Matroska also H.264 and HEVC (Codex's plan review). A prototype outside the repository found VP9 and AV1 read back clear through mediabunny with the hint `prefer-software`, VP9 matching ffmpeg's decode; VP9's alpha read with `no-preference` in video range, 16 to 235, a haze over the ground; H.264 in Matroska read back fully opaque though its alpha flag is set; HEVC read only with `no-preference` here, its alpha in video range; and Chrome's `<video>` element showed AV1's frame opaque black where WebCodecs read it clear, so a player's route matters as much as the file.
