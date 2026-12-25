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

Next step: a builder's, from `node tools/brief.mjs VNG-24`, after UVT-53; these three items are built one at a time.

Open question: None.

## Context and sources

- Codex's cross-lane read of 25 December, kept in the lane folder outside the repository as LEAD-2/codex-answer-landing-10.md; its line numbers are those it read
- The parent's decision of 2026-12-25, UVT-54, which opened this item
