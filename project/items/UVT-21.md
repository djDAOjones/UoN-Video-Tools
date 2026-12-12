# UVT-21 — The deploy's commit check leaves a merge at the newest out

## Intent

The deploy checks out `main` at depth 2 and runs the root's commit-ID
check on the newest commit. When that commit was a merge, the old check
walked past it and judged a commit cut from its history: two deploys
failed, run 48577049926 on 9df33c15 (the pull request #11 merge) and run
48777896575 on 57051dba (VH-255's merge), though the whole history
passes. The check now leaves a merge at the newest out, as merges are
everywhere else. The owner's word in chat, 2026-12-12: "open and fix,
the ussual codex astra max effort verification".

## Acceptance criteria

- In a shallow checkout without `BASE`, a merge at HEAD, read from HEAD's raw commit object, is left out and the output says so; an ordinary HEAD with its parent fetched is judged alone; one without its parent is not judged.
- The check's git ignores an inherited `GIT_DIR`, so a hook cannot point it at another repository.
- Tests on throwaway repositories with real shallow fetches reproduce both red deploys, with the old walk's choice asserted in each.
- `BASE` is unchanged (UVT-22 sets it after the rewrite).
- The root's `npm run check` green; no test deleted or skipped.

## Now

Updated: 2026-12-12

Next step: None.

Open question: None.

## Context and sources

- [The commit-ID check](../../scripts/check-commit-ids.mjs)
- [Its tests](../../scripts/check-commit-ids.test.mjs)
- [The deploy workflow](../../.github/workflows/deploy-pages.yml)

## Notes

- 2026-12-12 — Written by a session in the root chat, which left the work uncommitted in the main checkout; its decision records a Codex review there and the pre-existing points Codex noted.
- 2026-12-12 — Taken over on the owner's word, "take over UVT-21, check it and commit it", by the VH-257 session, as UVT-22's history rewrite needs the main checkout clean; this item file written then.
- 2026-12-12 — Codex (gpt-6.2-astra, max) said revise: the Decision line read as judging an ordinary HEAD whose parent is missing, and this file's Now carried a status; both reworded. It found the logic right and both fixtures failing under the old walk; its sandbox blocked the three new tests at mkdtemp, which pass here, 8 of 8.
