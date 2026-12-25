# UVT-57 — The tenth-landing read's root mends: a trim typed in minutes, the brand checks, the kit dialog's stale focus outline, the test lists

## Intent

Codex read everything landed from 97150be8 to 1112db7c as one change and found seven faults. The parent's are here, with a latent one from UVT-53. One can be met by a person today: a trim's end typed as minutes and seconds can keep a frame that the same time typed as seconds leaves out. The rest are checks that pass something wrong, and an outline that goes stale. Four stages, each landing on its own.

## Acceptance criteria

- stage 1, the trim (fault 1): an end typed `1:40.02` keeps exactly the frames an end typed `100.02` keeps, by the shared reading of a typed time and in RE in Schools (the Finisher's own reading is VH-269's); RE in Schools refuses a start of `100.02` with an end of `1:40.02` as no keep at all; no frame a correct trim keeps today is dropped
- stage 2, the brand checks (faults 3 and 7): the packs' reader refuses a colour role that draws on a face's token overridden elsewhere (`--font-mono` white under `:lang(zh)`, with `--interactive-active: var( --font-mono )`), keeping every rejection it makes today and Name Graphics' guard from VNG-24; a face whose last `src` names no file fails
- stage 3, the kit dialog's focus outline (UVT-53's assumption A2): the outline is right after a focused control or the window changes size, as for a 210 px field focused at 320 by 254 when the window then shrinks to 320 by 244; before VNG-8's stage 4 takes the dialog up
- stage 4, the test lists (faults 4, 5 and 6): `eslint.boundaries.js` reads `import('x' as const)`; a `.test.tsx` in `shared/core/` is left out of the shared core and worker projects, type-checked on its own and run in every gate that takes the shared tests, Name Graphics' half being VNG-27's, and is not added to the expected production files, which would contradict UVT-31; RE in Schools' Vitest list misses no test file, with a test like VH-267's that fails on any it would miss
- a failing proof first for each mend
- no test is deleted, skipped or loosened, and nothing `main`'s gate refuses passes
- every tool's gate is green where `shared/` changes

## Now

Updated: 2026-12-25

Next step: UVT-57.1, the kept range ends where the next frame starts; then stage 2, the brand checks, its failing tests first. Stage 1, the trim, is built as corrected: the typed time is mended where it is read, and the shared keep is as it was.

Open question: None.

## Context and sources

- Codex's reads of 25 December, kept in the lane folder outside the repository as LEAD-2/codex-answer-landing-31.md, 32 and 33; their line numbers are those they read
- the shared reading of a typed time, `shared/ui/trim-range-times.ts`; the shared keep, `shared/core/media/kept-range.ts`; RE in Schools' own reading of a time, `re-schools/src/core/text.ts` and `re-schools/src/core/trim.ts`
- wishes the later stages pay off: UVT-53.3 (stage 2) and the cast import in UVT-53.5 (stage 4)

## Notes

- 2026-12-25 — stage 1: Mediabunny's own packet lookup takes a time a hair before a frame as that frame, so the keep is given the right frame at either side of its start; its ranged read does not, which is why the cut has to be the frame's exact start.
- 2026-12-25 — stage 1 corrected: the keep is given a number and cannot know how it was typed; 60 + 40.02 and a cut one unit of the last place inside a frame are the same number, so the reading is the only place that can tell them apart.
