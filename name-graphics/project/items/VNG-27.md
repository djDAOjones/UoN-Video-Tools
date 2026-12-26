# VNG-27 — The tenth-landing read's Name Graphics mends: a Vitest list that misses no test file, shared .test.tsx among them

## Intent

Codex read everything landed from 97150be8 to 1112db7c as one change and found seven faults. One is met in this folder: a test that could pass the type check and never run.

## Acceptance criteria

- fault 6: the Vitest list misses no test file; `vite.config.ts`, about line 130, leaves some `.test.tsx` out, so a failing one could pass the type check and never run; with a test like the Finisher's TypeScript-projects test from VH-267 that fails on any test file Git lists and the list would miss
- a `.test.tsx` in the shared core runs in this tool's gate (Codex's third answer, 33), with UVT-57's stage 4
- no test is deleted or skipped; nothing `main`'s gate refuses passes

## Now

Updated: 2026-12-26

Next step: None; shipped 2026-12-26.

Open question: None.

## Context and sources

- Codex's reads of 25 December, kept in the lane folder outside the repository as LEAD-2/codex-answer-landing-31.md, 32 and 33; their line numbers are those they read
- The parent's decision of 2026-12-25, UVT-57, on the three items from that read, one for each ledger

## Notes

- 2026-12-26 — No instruction of the owner's for this item alone is recorded; it came from the parent's UVT-57.
- 2026-12-26 — `npm test` here ran 61 files and 1,254 tests on `main` at 60a71759 (GitHub run 51872039206); with this item, 62 files and 1,321, the 67 more all the new file's.
