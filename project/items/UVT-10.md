# UVT-10 — The preview builds both editions of the Finisher, each in its own folder, and the placeholder lobby links both

## Intent

The Finisher's VH-129 builds a staff and a student edition from one
source, finisher/dist/ and finisher/dist-student/. Its close needs
the preview to serve both, each in its own folder so that neither
service worker controls the other, and the placeholder staff lobby to
link both (its criterion; wish PLAN-14.1). The deploy workflow and
`lobby/` are this ledger's, so a parent item ships them, in the
owner's order of 2026-11-30 (PLAN-14), before VH-129 closes.

## Acceptance criteria

- The deploy workflow checks finisher/dist-student absent after the gates, beside the other clean checks, one test a line; after the staff build it builds the student edition with `npm run build:student` in `finisher/` at `BASE_PATH=/<repository>/finisher-student/`; it gathers finisher/dist-student into _site/finisher-student/ beside _site/finisher/, its page checked there; and before the upload it checks each staged page's title, the first title element, in its head, `UoN Staff Video Finisher` in _site/finisher/index.html and `UoN Student Video Finisher` in _site/finisher-student/index.html, a failed check stopping the run.
- `scripts/deploy-workflow.test.mjs` holds each: the clean check, run as CI runs it, fails on finisher/dist-student alone; each folder of the site, and every lobby link's, is built once by its own command from its own folder at its own base path, unguarded, the staff edition before the student's, before the site is gathered, copied from its own output and its page checked; the gather, the title checks and the upload run unguarded in that order, the upload taking `_site`; run as CI runs them, the gather on distinct fixture builds puts each page in its own folder and stops on a missing build, and the title checks pass the right pages and fail each page missing or titled otherwise in its head, alone.
- The placeholder lobby links **UoN Staff Video Finisher** to `finisher/` and **UoN Student Video Finisher** to `finisher-student/`, Video Name Graphics kept, still no script; `scripts/build-lobby.test.mjs` names the three links; `tests/a11y/project.mjs` declares them in its reading order, focus order, handoffs and reviewed snapshot, and the coverage file's evidence counts them; `npm run a11y` passes at AAA.
- What the change makes stale at the root is current: the README's preview addresses, `project/architecture.md`'s containers, and `NEXT_STEPS.md`'s order for today, its shape kept.
- The owner's answers that belong to the root are recorded verbatim with their dates, here and in the wish lines they widen; wish PLAN-11.2 is retired as paid by the Finisher's VH-129, on the owner's word.
- Root files only; `node tools/check.mjs` 0 failures; the root gate green; each step's Checked line; `main`'s Actions run green and the deployed preview serving both editions under their titles, the lobby linking each.

## Now

Updated: 2026-12-01

Next step: step 2, the deploy workflow and its test.

Open question: None.

## Context and sources

- [The order, PLAN-14](../decisions.md)
- [The Finisher's VH-129](../../finisher/project/items/VH-129.md)
- [The deploy workflow](../../.github/workflows/deploy-pages.yml)
- [The lobby](../../lobby/Lobby.tsx)
- [The lobby's declarations](../../tests/a11y/project.mjs)

## Notes

- 2026-12-01 — Raised from wish PLAN-14.1, promoted. Measured in the worktree at `eb641f3c`: the staff build at `BASE_PATH=/UoN-Video-Tools/finisher/` writes finisher/dist/index.html titled `UoN Staff Video Finisher`, the student build at `/UoN-Video-Tools/finisher-student/` writes finisher/dist-student/index.html titled `UoN Student Video Finisher`, both ignored by `finisher/.gitignore`.
