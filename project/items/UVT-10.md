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

Next step: step 4, the owner's answers that belong to the root, the wishes they widen and `NEXT_STEPS.md`.

Open question: None.

## Context and sources

- [The order, PLAN-14](../decisions.md)
- [The Finisher's VH-129](../../finisher/project/items/VH-129.md)
- [The deploy workflow](../../.github/workflows/deploy-pages.yml)
- [The lobby](../../lobby/Lobby.tsx)
- [The lobby's declarations](../../tests/a11y/project.mjs)

## Notes

- 2026-12-01 — Raised from wish PLAN-14.1, promoted. Measured in the worktree at `eb641f3c`: the staff build at `BASE_PATH=/UoN-Video-Tools/finisher/` writes finisher/dist/index.html titled `UoN Staff Video Finisher`, the student build at `/UoN-Video-Tools/finisher-student/` writes finisher/dist-student/index.html titled `UoN Student Video Finisher`, both ignored by `finisher/.gitignore`.
- 2026-12-01 — Step 2: the deploy workflow checks finisher/dist-student absent, builds the student edition after the staff's at its own base path, gathers it into its own folder and checks each edition's head title with `scripts/check-site-title.mjs` before the upload. The script, with no dependency, reads a title only from the plain head Vite writes — UTF-8 bytes with at most one byte-order mark, `<!doctype html>`, `<html>`, `<head>` opening with a quoted `<meta charset="utf-8">` in the first 1,024 bytes, then meta, link, base, style and script tags (no `<!--` in a script, no escape character) before a title with no character reference — and is built to read none from a page of any other shape. On both editions built locally it read `UoN Staff Video Finisher` and `UoN Student Video Finisher` and refused each swap; its tests refuse a title in a comment, script, template, attribute or the body, an end tag or text before the title, a character reference, a missing doctype, two byte-order marks, another charset, an unquoted one or none, and bytes that are not UTF-8. `scripts/deploy-workflow.test.mjs` reads the site's folders from a table, independent of the lobby, admits only the three builds between the clean check and the gather and only the gather's own commands in it, reads values only in this workflow's own layout (a literal block for `run`, its lines starting exactly ten spaces in, single-line values otherwise, ASCII spaces, printable ASCII and line feeds alone) and refuses any other form, so a check cannot pass on a value YAML reads otherwise, and runs the clean, gather and title commands under bash -e on fixtures; each of the twenty-nine mutation probes of the workflow in the lane failed it, the review's fifteen rounds among them.
- 2026-12-01 — Step 3: the placeholder lobby links **UoN Staff Video Finisher** to `finisher/` first, as the pointer journey checks it, then **UoN Student Video Finisher** to `finisher-student/` and Video Name Graphics, still no script. `scripts/build-lobby.test.mjs` holds the page's exact label and address pairs in order; `tests/a11y/project.mjs` declares the three links in the reading and focus order and their handoffs; the snapshot, recaptured by `npm run a11y:sample` on the new page, matched the one written from the source line for line; the coverage file's evidence counts three links; `npm run a11y` passed at AAA for the page's one state and all eight journeys, a keyboard handoff for each link among them (P09). The README gives both editions' preview addresses and `project/architecture.md` draws the Finisher's two editions in their own folders. Rule 8: WCAG 2.2 AAA (`wcag-2.2-aaa`) 2.5.5, each new link a 44 px target by the existing token `--target-min`, 2.5.3, its name its visible text, 1.3.2 and 2.4.3, reading and focus order declared and checked; Carbon (`carbon`) Accessibility, the profile's AAA overriding Carbon's AA defaults, so all three links take the 44 px `--target-min`, in the placeholder of D14, plain HTML with no Carbon component, the real lobbies UVT-6.10; Nielsen (`nielsen`) 2 and 6, each link names its edition.
