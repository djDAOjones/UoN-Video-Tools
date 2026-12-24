# UVT-27 — The University's brand in one place, `shared/brand/uon/`

## Intent

The University's logo, colours and typeface are in the repository more
than once: the Finisher's own copies, and the same bytes in `shared/`
for the lobbies and RE in Schools. The owner said yes on 2026-12-24 to
one copy (PLAN-20, PLAN-23). This item gives that copy its lasting
place and names, and its own guard, so the Finisher can switch to it
and delete its copies (VH-260).

## Acceptance criteria

- The brand's tokens, logo, Lora Bold and its licence are in `shared/brand/uon/`, each file's SHA-256 the same before and after.
- `scripts/shared-brand.test.mjs` holds the four files to fixed digests and the language key to its exact value; a changed byte in any of the four fails it.
- The lobbies' built pages are byte for byte as before; RE in Schools' snapshots are unchanged.
- Stage 1 and VH-260's first stage land as a pair, since nothing compares the two copies between them.
- Stage 2, after VH-260: the shared READMEs say the switch is made, and the item closes.

## Now

Updated: 2026-12-24

Next step: stage 2, once VH-260 is on main.

Open question: None.

## Context and sources

- [PLAN-20, PLAN-23 and UVT-27's decision](../decisions.md)
- [The brand files' readme](../../shared/brand/README.md)
- [The digests](../../scripts/shared-brand.test.mjs)
- [The lobbies' build](../../scripts/build-lobby.mjs)
- [RE in Schools' pinned media](../../re-schools/scripts/media-manifest.json)

## Notes

- 2026-12-24 — Stage 1. The four files moved by `git mv`, the lobbies' build, the lobby mock-ups and RE in Schools following in the same commit. Two readers the plan did not name: `project/items/UVT-11.md` linked to the Finisher's token file, a dead link once VH-260 deletes it; and RE in Schools' `re-schools/src/config/card.ts`, `re-schools/src/ui/theme.scss` and `re-schools/tests/a11y/project.mjs` named the old path in comments. One byte added to each of the four files, in a copy, failed the test each time. Codex approved the stage; its wording points are taken, its two others are wish UVT-27.1.
