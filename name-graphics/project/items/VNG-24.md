# VNG-24 — The cross-lane read's Name Graphics mends: the file check's row median, and spaces inside var()

## Intent

Codex read everything landed since its audit as one change (7fce1de1..97150be8) and found two faults in this folder: a check of the made files that passes something wrong, and a colour reader that refuses something right. No person meets either today.

## Acceptance criteria

- Finding 3: on a `[22,22,22,232]` video bar, one letter grey 249 and the rest white gives that letter 6.76:1 contrast, but the row's median stays white and passes (`scripts/check-files.mjs`, lines 143 and 245)
- Finding 7: UVT-53's C2 mend still leaves `--text-primary: var( --neutral-grey-100 )` rejected by Name Graphics' separate colour reader (`test/carbon-theme.test.ts`, line 188)
- a failing proof first for each mend
- no test is deleted, skipped or loosened
- every tool's gate is green where `shared/` or a shared copy changes

## Now

Updated: 2026-12-25

Next step: finding 7, on the owner's word; stage 1, finding 3 and the theme test's added checks, is built. The wider reader is kept on the branch lane/VNG-24-2.

Open question: Owner: may the theme test's reader follow `var( --x )`, as finding 7 says, knowing it then passes in that spelling a wrong pair no test measures, as it does today without the spaces; or shall it go on refusing the spaces?

## Context and sources

- Codex's cross-lane read of 25 December, kept in the lane folder outside the repository as LEAD-2/codex-answer-landing-10.md; its line numbers are those it read
- The parent's decision of 2026-12-25, UVT-54, which opened this item

## Notes

- 2026-12-25 — Stage 1: finding 3 met; finding 7 not, its line above waiting on the owner. Codex read the wider reader seven times and blocked each; finding 3's mend stood each time. The added checks list the uses and pairs known, and a pair on no list still passes. No instruction of the owner's for this item alone is recorded.
