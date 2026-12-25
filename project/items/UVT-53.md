# UVT-53 — The audit's root mends, and the Finisher's two deferrals

## Intent

The shared base is mended where Codex's audit of 25 December found a
fault or a check that could pass something wrong or refuse something
right, and where the Finisher deferred two mends to the parent in
VH-266. The record must hold these in the parent's ledger, since a
deferred line that crosses ledgers belongs in the other one, so that
VH-266 may land.

## Acceptance criteria

- VH-266.1: `trimFieldValue` in `shared/ui/trim-range-times.ts`, line 67, takes a correct end, `1:40.02` on a video of 100.02 seconds, by the Finisher's mend: a time up to 1e-9 s past the length, as the lesser of the two; not the audit's own mend for A1, which Codex blocked as refusing two correct entries
- VH-266.2: `normaliseKeptRange` in `shared/core/media/kept-range.ts` no longer refuses a cut that keeps exactly three seconds, from 1.1 to 4.1 say, with the same allowance
- B2: the dialog's focus outline is drawn inside the field when there is no room outside, tested at that height (`shared/styles/parts/dialog.scss`, line 6, `shared/ui/dialog.tsx`, line 95)
- C1: any declaration whose name cannot be read is refused, and `parseBlock` uses the same bounds (`shared/brand/pack-tokens.ts`, line 166)
- C2: `var( --x )`, with spaces inside the brackets, is allowed (`shared/brand/pack-tokens.ts`, line 184)
- C5: the arguments of `importActual` and `importMock` are checked, with a probe (`eslint.boundaries.js`, line 97)
- C6: `import.meta.glob` patterns are checked outside `shared/core/` too, with probes (`eslint.boundaries.js`, line 99)
- C7: encoded parent folders are refused, with a probe (`eslint.boundaries.js`, line 60)
- C10: the worker probe uses a name no file has, and requires the missing-`document` error at it (`scripts/shared-core.test.mjs`, line 162)
- C11: the shallow-clone guard comes before the early return, with the case (`scripts/check-commit-ids.mjs`, line 154)
- C12: commit headers carry a marker that no file name can hold (`scripts/check-commit-ids.mjs`, line 137)
- each mend has a failing proof first
- no test is deleted, skipped or loosened
- every tool's gate is green, since `shared/` is every tool's base

## Now

Updated: 2026-12-25

Done: stage 1, the shared trim (VH-266.1 and VH-266.2); stage 2, the kit's dialog and the packs' reader (B2, C1 and C2), with the test of a pack's faces, which asks each face for its own name and file.

Next step: stage 3, the root's checks (C5, C6, C7, C10, C11, C12), and the item closes with it.

Open question: None.

## Context and sources

- `finisher/project/wish-list.md`, the lines VH-266.1 and VH-266.2, as they stand on branch `land-VH-266-1`
- Codex's audit of 25 December of 3f8b022b..7fce1de1, findings B2, C1, C2, C5, C6, C7, C10, C11 and C12, kept in the lane folder outside the repository as CODEX-AUDIT/findings.md; its line numbers are those it read
- `project/rules.md`, "Deferred work crossing ledgers is a line in the other ledger"
