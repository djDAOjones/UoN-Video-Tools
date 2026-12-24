# UVT-32 — The sound: the Finisher's 12 general sound files and its output check in shared/core/

## Intent

The sound code is general, so it gets one home. The Finisher makes the
same sound after the move as before it.

## Acceptance criteria

- The files the map lists under "Sound", but for `finisher/src/audio/warnings.ts`, and `finisher/src/media/output-verification.ts` are in shared/core/.
- `biquad.ts`, `kweighting.ts` and `loudness.ts` arrive byte for byte. `truepeak.ts` arrives with one change, its clipping level a required argument, since its import of the Finisher's settings cannot come with it.
- Every setting the map names is a required argument, with no default in `shared/`.
- The general test cases move with the files, on values of their own; the cases that prove the Finisher's numbers stay in the Finisher.
- The same signals give identical numbers before and after, and the EBU harness passes on the shared files, never weakened.
- The owner has landed the rules' new line for the three protected files' paths, prepared here.
- It lands after the owner lands the signed wording (wish PLAN-20.4), back to back with the Finisher's switch, VH-250's step 4.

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
