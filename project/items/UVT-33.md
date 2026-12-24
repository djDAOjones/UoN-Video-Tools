# UVT-33 — Reading and timing: the Finisher's file reading, frame timing and picture checks in shared/

## Intent

Any tool that opens a video needs to read it, time its frames and tell
a damaged file from a good one. That code gets one home.

## Acceptance criteria

- The files and parts the map gives this item are in shared/core/media/ and shared/media/.
- No file in shared/core/ reaches mediabunny, even by `import type`; `Shortfall`, `EndedEarly`, `ContentClass`, the source report's types and `UnreadableFileError` with its reasons have files of their own there, so VH-250's step 7 can put their callers in the core.
- Every setting the map names is a required argument, with no default in `shared/`.
- The general test cases move with the files, on values of their own; the cases that prove the Finisher's numbers stay in the Finisher.
- `finisher/src/media/ends-early.ts` keeps `cardTellsMade`, and `finisher/src/media/pipeline.ts` keeps the job.
- The same inputs through the old and the new code give the same results; nothing in `finisher/` changes here.
- It lands after the owner lands the signed wording (wish PLAN-20.4), back to back with the Finisher's switch, VH-250's step 5.

## Now

Updated: 2026-12-24

Next step: None.

Open question: None.

## What VH-250's step 5 keeps in the Finisher's tests

The shared tests pass numbers of their own, so they still pass when a
Finisher setting changes. These cases, in `finisher/src/media/` at
`b1fe2974`, stay there and pass the values from `finisher/src/config/`;
the rest of each file goes, its general cases being in `shared/`.

| Test file | Stays | What it holds |
| --- | --- | --- |
| `framerate.test.ts` | "snaps the NTSC rates", "snaps typical screen-recording rates" (26 to 25), the Teams and PowerPoint cases, "never rounds upward from below the lowest standard rate", "rounds at and above the floor" | the five standard rates |
| `freeze.test.ts` | the black flash, the blown white frame, the "ordinary change in brightness", both fades, the one-frame flash | the tolerance of 16 and the noise floor of 3 |
| `matroska-cut.test.ts` | "the decision", all four cases (a 10 s file read to 9.5 s is whole); through `matroskaCutShort`, one whole file, one cut finished file and one cut file saved as it went, whose last block alone tells | the 1 s margin and the bytes read |
| `kept-range.test.ts` | the whole-file range with a rounding at each end, the refusals ("at least 3 seconds"), the shortest keep | the 0.001 s tolerance and the 3 s minimum |
| `content-class.test.ts` | "the thresholds" and "the corpus", whole | the three thresholds, on 21 recordings |
| `ends-early.test.ts` | "the analysis pass, over a real file", whole; in "the length made", the four cases that call `madeBeforeTheCard` (the file cut at 70% says 0:07, not 0:10); "the release guard", whole; the audit's file ("names both tracks") | `analyseSourceAudio`, `formatClockTime` and `cardTellsMade` joined to the shared reads, and the 1 s margin |
| `sub-block-sound.test.ts` | whole, its imports changed | the sound pass against `shortfall` |

Three settings have no test today, so step 5 adds a case for each: the four
formats `inspectFile` accepts, the freeze's 0.5 s search, and the five numbers
the picture is sampled by, since the recordings' figures were measured
already. The brightness case is written against the tolerance's own name, and
the listed cases pass with a noise floor of 2, so step 5 also states 16 and 3
as numbers.

## Context and sources

- [The engine's map](UVT-29.md): each file's settings, tests and place
- [The decisions](../decisions.md): UVT-29, PLAN-20
- [The shared folder's rules](../../shared/README.md)

## Notes

- 2026-12-24 — Filed by UVT-29, with its ID from the sprint's lead.
- 2026-12-24 — What step 5 passes: `framerate` its five rates; `normaliseKeptRange` the edge tolerance and shortest keep; `declaredExtent` and `pictureMadeEndSeconds` the edge tolerance, before the signal; `shortfall` and `endedEarly` the margin; `findFreezeFrame` its three numbers (0.5 s, 16, 3); `measureContentClass` its eight; `inspectFile` the four formats, the rates, the Matroska settings and its three sentences, and `openInput` the formats. Every `CancelledError` and `throwIfAborted` must come from `shared/media/abort.ts` in that one step: two classes of the name would report a cancelled job as failed.
- 2026-12-24 — The three sentences for an unreadable file move into the Finisher's settings at step 5, so `finisher/test/readability.test.ts` must read them there, not only in `inspect.ts`'s new place. `job.worker.test.ts` replaces `inspect` by path, so its stand-in must name the new one.
- 2026-12-24 — Compared in one Node process over 38 functions: drawn numbers, and nine files built in memory, each whole and cut at eight places. Codex (gpt-6.3-astra) approved it twice, the second time after the types moved to the core, and its wishes were taken. The two that draw, `findFreezeFrame` and `measureContentClass`, ran on a stand-in canvas and samples; no browser was run.
- 2026-12-24 — Closed with VH-250's step 5 (3949bee5), on one branch so that they land in one push. The Finisher's copies are gone, and each of the 23 settings it passes was changed in turn and made a Finisher test fail. The two that draw have now run in a browser, in the page's site and Xerte builds; VH-250's Notes hold the figures.
