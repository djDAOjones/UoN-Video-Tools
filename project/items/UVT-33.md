# UVT-33 — Reading and timing: the Finisher's file reading, frame timing and picture checks in shared/

## Intent

Any tool that opens a video needs to read it, time its frames and tell
a damaged file from a good one. That code gets one home.

## Acceptance criteria

- The files and parts the map gives this item are in shared/core/media/ and shared/media/.
- No file in shared/core/ reaches mediabunny, even by `import type`; `Shortfall` and `ContentClass` have files of their own there.
- Every setting the map names is a required argument, with no default in `shared/`.
- The general test cases move with the files, on values of their own; the cases that prove the Finisher's numbers stay in the Finisher.
- `finisher/src/media/ends-early.ts` keeps `cardTellsMade`, and `finisher/src/media/pipeline.ts` keeps the job.
- It lands after the owner lands the signed wording (wish PLAN-20.4), back to back with the Finisher's switch, VH-250's step 5.

## Now

Updated: 2026-12-24

Next step: the files added, once UVT-31's check is merged.

Open question: None.

## Context and sources

- [The engine's map](UVT-29.md): each file's settings, tests and place
- [The decisions](../decisions.md): UVT-29, PLAN-20
- [The shared folder's rules](../../shared/README.md)

## Notes

- 2026-12-24 — Filed by UVT-29, with its ID from the sprint's lead.
