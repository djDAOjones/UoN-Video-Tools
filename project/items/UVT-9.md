# UVT-9 — Phase 11's close: the shared defaults switched on for every folder, the lobby's extended run, NEXT_STEPS rewritten, the phase closed

## Intent

UVT-7 offers the app pack's compiler checks and lint layers for each
tool to take up in its own item, because a parent commit cannot mend a
tool's files. Once both tools have taken them up, the root makes them
the default for every folder, so the repository is as though it began
on the stack, and closes the phase in this ledger.

## Acceptance criteria

- The pack's compiler checks (`erasableSyntaxOnly` among them) and ESLint layers switched on in the root's base for every folder, `shared/` included, every gate green; each resolved config that changes named in the decision.
- The lobby's extended accessibility run (`npm run a11y:extended`, which UVT-8 installs), attended by the owner, its outcome dated and its coverage reconciled.
- `NEXT_STEPS.md` rewritten for what is then left; VH-129 no longer waits on this item (PLAN-14, 2026-11-30).
- Phase 11 closed: reconciled against PLAN-11's Items, marked closed, the next phase's first item named with a reason, `verbs/recall.md` run.
- `node tools/check.mjs` 0 failures; the root gate green; each step's Checked line.

## Now

Updated: 2026-11-30

Next step: after VH-252 and VNG-15; by PLAN-14 the Finisher's rebuild, and with it this close, follows VH-129 and Name Graphics' build to VNG-6.

Open question: None.

## Context and sources

- [The plan, PLAN-11](../decisions.md)
- [The order of work](../../NEXT_STEPS.md)

## Notes

- 2026-11-26 — Opened by PLAN-11 after Codex's review of the draft plan found that switching the shared defaults on in UVT-7 would break the Finisher's gate (25 compiler errors, 10 lint errors) in files a parent commit cannot change.
- 2026-11-30 — PLAN-14: VH-129 and Name Graphics' build come before the Finisher's rebuild and this close; the `NEXT_STEPS.md` criterion reworded, since VH-129 no longer waits here.
- 2026-12-23 — For this item's rewrite of `NEXT_STEPS.md`: the page still has VNG-3 waiting on the owner's Clipchamp check (the order's point 2, the table's Name Graphics row, the first line of "The owner's own"). The owner answered on 2026-12-23, and Name Graphics' decision of that day, VNG-3, names the format. The page, last changed on 2026-12-09, names none of RE in Schools' items nor UVT-19.
