# UVT-18 — RE in Schools on Xerte, its primary home: the flat build and the package with the organisations' media

## Intent

The owner chose Xerte as RE in Schools' primary home on 2026-12-09,
"build xerte and add to project plan. its where it will primarily be
hosted", and wants something to show the team soon. The tool gets the
Finisher's Xerte pattern: a relocatable, flat build, and one command
that makes the zip the owner uploads by hand. Unlike the Finisher's,
this zip carries the organisations' media from `private-media/`, so it
is made on the owner's disk alone and never committed, pushed or put on
Pages; the GitHub preview stays the placeholder copy.

## Acceptance criteria

- `vite build --mode xerte` in `re-schools/` writes `dist-xerte/`: `base: './'`, no folders, every file beside `index.html`, each pinned media file under a flat name of its own (an illustration and its thumbnail apart), which the page reads; the Pages build unchanged.
- `npm run package:xerte` builds, refuses a dirty tree, a missing or incomplete private set, a folder in the build or the zip, and a build that fails the media safeguards in their flat form; puts the organisations' files in the zip alone; writes `README-HOSTING.txt`; zips into the root's `release/`, named for the build id.
- `check:build` builds and checks the flat layout with placeholders beside the Pages build; tests cover the flat names, the flat check and the package's refusals; the deploy workflow and its media check untouched.
- Served from a nested folder on localhost with the real media, the package makes a short video end to end in the browser.
- Each step reviewed as the model policy says; every gate green; `node tools/check.mjs` 0 failures.
- The owner uploads the zip to Xerte and tries it there (only a person can); at the close, the Xerte page's address goes in the README's hosting note and the architecture.

## Now

Updated: 2026-12-09

Next step: once the hosting questions below are settled, the owner uploads only the zip whose build id names step 2's commit (in the root's release folder, named uon-re-schools-video-tool-, the build id, then -xerte.zip; not step 1's zip, whose University card scales, nor the -uncommitted trial, both kept as evidence) to the tool's own Xerte project and tries it there; then the close, which retires wish UVT-12.10.

Open question: the owner's, before or with the upload: the music's licence for Xerte (UVT-12.9); whether the page is limited to University sign-in, and whether the accessibility exception signed for the preview holds for Xerte too, this item's two wishes; captions (UVT-12.12); the Xerte page's address, for the README and the architecture.

## Context and sources

- project/decisions.md — UVT-18, 2026-12-09; UVT-12, steps 2 and 3, 2026-12-08; UVT-11, step 6, 2026-12-04
- finisher/DEV-INFRASTRUCTURE.md — "Xerte package"
- finisher/scripts/package-xerte.mjs
- scripts/zip.mjs
- re-schools/scripts/package-xerte.mjs
- re-schools/scripts/private-media.mjs
- re-schools/vite.config.ts

## Notes

- 2026-12-09: checked in the browser pane from a nested folder (users, a page number, media) on localhost with the real media: every file fetched by its flat name, the worker from that folder, a 4 s H.264/AAC recording made into a 16 s H.264/AAC 640 × 360 video.
- 2026-12-09: a first zip built gateless from the uncommitted tree on the owner's word, named `-uncommitted`, smoke-tested the same way: a 0:15.9 H.264/AAC video; the committed tree's zip replaces it.
- 2026-12-09, step 2: the owner viewed step 1's zip, "Otherwise it is good", and asked that the University's animation fade or push, never scale, by its brand; the University's logo now fades in at one size, checked in the page's preview over 35 frames.
