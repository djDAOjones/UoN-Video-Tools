# Decisions

<!-- Newest first. Never edit an old entry; supersede it. Rule 1 reads
     exactly the latest ten entries' heading, Decision line and Deferred
     line, newest first. The Decision line states the what and its
     one-line why; Rationale holds evidence and detail, read on demand.
     The slice fails at close over 1,000 words. Entries the migration
     inventory lists are inherited and read as heading and Deferred
     line only; this ledger inherits none — the canon decision log is
     frozen under pm_skills/ and indexed by project/history.md. Grammar:
     ## YYYY-MM-DD — ID — title
     **Decision:** what was decided and its one-line why.
     **Rationale:** evidence and detail, in the terms another session
     would need.
     **Supersedes:** YYYY-MM-DD — ID — title, or "none".
     Optional **Deferred:** comma-separated target IDs, or "none".
     A PLAN-N entry also has **Items:** with its phase IDs. A later
     PLAN-N Items list replaces the whole list and supersedes the
     earlier; a closed phase is checked against the list no other
     supersedes. Optional **Retired:** names items retired unshipped,
     comma-separated, the reason in the entry: neither open nor
     shipped, never reopened.
     Budget 45 live entries: when the validator warns, tools/archive.mjs
     moves the oldest entries verbatim to project/decisions-YYYY-MM.md,
     beside this file, listed in project/archive-index.md. -->

## 2026-12-26 — VH-270 — A Submission card's running time is the length of the file made, counted by one sum before the encode and after it

**Decision:** The length made is now one sum, `src/core/made-length.ts`: the finished file's picture, in whole frames at its own rate, or the sound given out, whichever is longer. Pre-flight and the encode both call it. Because each had a sum of its own, a finished trimmed video was refused where the two fell either side of a half second, and some that passed printed a time that was not theirs.
**Rationale:** On `main` at bfcfdb78, 40 of the 51 files tried through the worker failed: 7 rightly trimmed videos were refused, others printed another length than the finished file's, or counted one that is not a whole number of its frames.

- **What a person sees:** a video is no longer refused for this, but for the rare files named below. The running time can be a second longer or shorter than it was where the length is within a frame or so of a half second, where the sound was too little to keep, where the picture is shown from later than zero, or where the "Smaller file" output runs at another rate than the source. Nothing else changes: not the video, its sound, its loudness, or any warning.
- **Printed lengths that change,** `main` then now, the new one being the finished file's own frames or sound:
  - 24 frames a second with sound, 0.09 to 3.56: `0:03`, now `0:04`, 84 frames, 3.5 s; with AAC sound, by Codex's sum, `main` refused it
  - 24 frames a second kept from 17/24 to 101/24, silent and with a block of sound at the cut: `0:03`, now `0:04`, 84 frames; asked for as 0.72 to 4.20, the trim's own rounding still keeps an 85th
  - 50 frames a second, silent or with sound from 0.17 s, 60.53 to 100.02: `0:39`, now `0:40`, 1,975 frames
  - 60 frames a second, silent, 0 to 3.47, smaller file: `0:03`, now `0:04`, 105 frames at 30
  - 85 frames at 25 a second and a sliver of sound the job leaves out, 0 to 4: `0:04`, now `0:03`, 3.4 s
  - silent, shown from one second in, 0 to 4: `0:04`, now `0:03`, 75 frames at 25
  - silent, 88 frames at 25 a second, the first before zero: `0:03`, now `0:04`, 3.52 s
  - Matroska whose last blocks of sound overlap: `0:03`, now `0:04`, 168,960 samples, 3.52 s
  - Matroska whose frames overlap at a splice, 0 to 3.48: `0:03`, now `0:04`, 175 frames at 50
  - Matroska with clusters of one frame that overlap before the cut, kept to 3.49: `0:03`, now `0:04`, 88 frames at 25
  - HEVC whose first frame shown cannot be decoded, 88 frames at 25 a second: `0:04`, now `0:03`, 87 frames
  - a last frame four seconds long that is over before the sound starts at 8 s, 0 to 11.4 and 0 to 8.2: `0:11` and `0:08`, now `0:04`, 100 frames at 25
  - 25 frames a second from 15 microseconds in, with 3.25 s of sound from 0.25 s: `0:03`, now `0:04`, sound to 3.5 s
  - silent, cut short before a frame under a millisecond long, 0 to 3.50: `0:03`, now `0:04`, 175 frames at 50
- **Refused on `main`, now taken,** each `0:04`: a frame one tick long before the cut, silent and with sound; a 90 kHz clock with 44.1 kHz sound, trimmed 0.025 to 3.525 and 1.01 to 4.49; 105 frames at 30 a second on a clock of ten million ticks, silent and with sound; and 50 frames a second kept to 3.8 with a frame at 3.7800001.
- **A part with nothing in it:** a trim past the end of the picture, with no sound there, was refused with a card and made without one. It is now made with one too, and the card says `0:00`, which is what the file holds: the last frame once, or the card alone.
- **How the picture is counted:** Mediabunny puts each frame in the place its start falls in and holds the last to the place its end falls in. The sum does the same arithmetic on the same times, with no allowance, and the encode stamps its frames with the sum's own functions, so the two cannot part. Pre-flight walks the packets as the encode's read does, from the same key frame and in the order stored, times each as the decoder gives it back, and stops once no kept frame can still come. It then reads the last few; where one is not in the file, the walk is made again with the bytes, to the first that is missing. Nothing is decoded, since a recording can have one key frame in an hour. The HEVC frames Mediabunny drops after a first key frame are told as it tells them, by their type (`src/core/hevc-dropped-frame.ts`). It also measures the sound encoder's delay, by which the encode moves the picture; the job reuses that measurement.
- **How the sound is counted:** where it joins, and every sample given out, to the file's next whole sample, as Mediabunny's resampler ends it; by a rounding there the file can hold one sample more, 21 millionths of a second. Where Matroska clusters of sound overlap, a second read can start in another cluster than the first; pre-flight then counts the sound again, as the encode will read it. Where the last block says it ends is kept for the warning of a file that stops early, which has not moved.
- **Known, and left:** in a silent video a frame's start can fall a rounding short of its place, and Mediabunny then really makes one frame fewer. The card says what the file holds with no closing: a silent keep of exactly 3.5 s may print `0:03`. With a closing the last frame is held until the closing starts, so the picture before it runs that frame longer than the card counted. Wish VH-270.1 would end both.
- **Known, and rare:** a card can still part from the video for a file with frames stored out of order and no table saying so, where the last frames differ in length (wish VH-270.4), and for a file cut short whose frames are stored more than sixteen out of order. `main` can take such a file where this refuses it.
- **Landed over a BLOCK, by the lead's decision of 26 December, grade A:** `main` takes a Matroska file without cues whose clusters of sound overlap in time, or are stored out of time order, and this can refuse it. Codex's seventh read, on 3a448367, is a BLOCK on three such files whose clusters overlap; asked of the lead's decision, Codex passed it the same day and added the clusters stored out of order, a case traced and not run. None is mended in this stage (wish VH-270.5). Mediabunny starts a read by what it has read before, and the encode reads picture and sound at once, so no count made beforehand is sure; the second count above settles the plain case, not all. The lead's reasons: neither the lead nor Codex knows an ordinary recorder or editing route that writes such a file, and clusters of sound in order and apart avoid all of it, while `main` refuses seven kinds of ordinary trimmed video that this takes. It is the exception to the item's second criterion, recorded there.
- **Proof:** `src/adapters/made-length.test.ts` sends files built byte by byte through the real worker, pipeline and Mediabunny and counts the finished file's frames: 116 tests, 61 of them failing on `main`. The laced Matroska, the 60 frames a second at high quality, the two files stored out of order, the file cut part-way, the block with no whole sample kept, the picture 300,000 seconds in, the 3.3 seconds of sound, the HEVC picture led by a frame that decodes, and the warning pass on both: they are controls. By hand on GitHub's Linux, 4,000 made-up files and trims went through both trees: every video `main` made was made, with the same frames and warnings, and every length printed was the finished file's. No expectation of an earlier test changed; the helper in `src/adapters/ends-early.test.ts` that composed the old sum calls the new one. Node has no codec, so the coders and the canvas are stood in, by Mediabunny's own places for them; a real export is still a person's to check. Digest rule applied: house-conventions, Testing: one regression test for each fault, and no mocked encoder taken as proof of a real one.

**Assumption:** VH-270.A1 — pre-flight counts with the title card before the content and no closing, since only a card prints the length and the closing is chosen after pre-flight — undo: `lengthToMake` in `src/adapters/length-to-make.ts`.
**Assumption:** VH-270.A2 — in Safari a frame's start comes back in whole microseconds, so pre-flight asks which browser it is in by Mediabunny's own test, which it does not export — undo: `startsInMicroseconds` in the same file.
**Supersedes:** 2026-12-26 — VH-270 — The length on a Submission's card and the length made are to be one sum, mended here and not in `../shared/`
**Deferred:** none

## 2026-12-26 — VH-270 — The length on a Submission's card and the length made are to be one sum, mended here and not in `../shared/`

**Decision:** VH-270 is opened: pre-flight and the encode are to work out the length made by one function each for the picture and the sound, in this folder. Because a finished trimmed video can be refused today when the two sums fall either side of a half second.
**Rationale:** The parent's UVT-57 (its decisions of 2026-12-25) tried three times to settle the two numbers after the fact, in `../shared/media/ends-early.ts`; each time Codex found a video newly refused, since that function is not told the cut. The cause is here: `src/adapters/audio-plan.ts` counts kept samples and `src/adapters/pipeline.ts` caps a block's end at the cut. Codex's case on `main`: 24 frames a second with 48 kHz sound, trimmed 0.09 to 3.56, card `0:04`, made 3.4999999999999996, `0:03`, refused. The criteria are in `project/items/VH-270.md`.
**Supersedes:** none
**Deferred:** VH-270

## 2026-12-25 — VH-269 — Stage 1: Report a problem keeps the focused control and its ring whole in a short window, and the source guard reads `tests/`

**Decision:** In a window too short for it, Report a problem now scrolls itself, by the least distance, so that the control with focus and its whole ring are in view, and its message and details boxes are shorter. The source guard reads `tests/`. Because the dialog's edge cut the ring, and a test there could bring in another tool unseen.
**Rationale:** The lead's decision of 2026-12-25 on two questions from this stage, corrected by Codex's read of it.

- **What was wrong,** in Chromium: on opening, the ring of the message box ran past the dialog's edge by 43 px at 320 by 162, by 85 at 401 by 162 and by 67 at 320 by 300, where the box itself would fit, since the browser scrolls to the text's line and not to the box. It scrolls nothing as a window shrinks: 320 by 400 to 300 cut it by 67 px. The details box, a stop for the Tab key once open, was 224 px tall where the dialog shows 128. The summary and the three buttons were whole.
- **What a person sees now:** the dialog may scroll by itself to keep the focused control whole. At 320 by 300 it opens 67 px down, its heading out of view; the dialog is still named by that heading, so a screen reader says it. In a window under about 268 px tall, or 226 where it is no wider than 400, the message box is shorter, 64 px at 162, so that its label, its error and its ring are in view together; under about 274 px the details box is too, 112 px at 162. Each scrolls inside. A message box dragged larger stops where its label and its error would no longer show with it. Nothing else changes: not the ring's look, the dialog's size or words, or the page.
- **When it scrolls:** when focus comes to a control that shows a ring; and when the dialog or that control changes size, if the ring was whole at the old size. That is proved for the cases in the test below, not for every timing: a scroll found as the window changes size, while a wheel is turning or until the dialog has then stood still for two frames, is taken for the person's, and a ring it leaves cut stays cut until the next focus. A ring the person scrolled out of view stays out. While the pointer is pressed nothing moves, and a scroll the person makes then stands as it is let go. It never moves focus, has no animation and leaves the page behind alone.
- **How:** `src/ui/keep-focus-whole.ts`, by the sum `revealStatus` already had (VH-232), and two caps in `app.css`, which hold whether or not the script runs. Without the script the dialog scrolls as it did.
- **The departure:** the item's line asked for the ring inside the control, as the page kit's dialog draws it since the parent's UVT-53. It stays outside: a ring inside a control the dialog's edge cuts is cut with it, and in light the primary button is the ring's own colour.
- **Proof:** `test/report-dialog-focus.test.ts` in the gate, in Chromium. The whole page in Chromium, Firefox and WebKit by hand on 2026-12-25, the journey `report-outline-whole`: before, 33 of 63 rings cut in Chromium, 39 of 63 in Firefox and 27 of 55 in WebKit, where the details box is no Tab stop; after, none. It walks every control both ways at 320 and 401 by 162, opens the dialog at six more sizes, shrinks the window five times and drags the handle.
- **WCAG 2.2:** 2.4.12, no part of the focused control hidden, and 2.4.13, the pixels of each control's ring, the details box's too, counted at 3:1 against a 2 px perimeter, in light, dark and Chromium's forced colours, the invalid box among them: met at 320 by 162. 2.4.11 follows from 2.4.12. 1.4.10: at 320 by 256 nothing scrolls sideways, and the details box, 18 px shorter there, still scrolls to its end. Digest rules applied: wcag-2.2-aaa, 2.4.12 and 2.4.13; nielsen, status visible.
- **The guard:** with a throwaway `tests/a11y/example.test.ts` importing Name Graphics by a cast name, the guard as it was passed and the new one fails, naming the file. It refuses `require` and Node's `createRequire` by name too, in every folder it reads, since either could load another tool where no check looks; nothing here used them. What else it asks of `src/` and `test/` is unchanged.

**Assumption:** VH-269.A1 — the message box keeps one line in any window, and leaves its label and its error a line each — undo: `--message-room` in `app.css`.
**Assumption:** VH-269.A2 — a drag of the box's handle, or a press on a box partly out of view, is answered when the pointer is let go — undo: take `pressed` out of `src/ui/keep-focus-whole.ts`.
**Assumption:** VH-269.A3 — on taking focus the message box brings its label and its error into view with it, since a box alone does not say what it is for — undo: take `field` out of the same file.
**Assumption:** VH-269.A4 — the four `.mjs` files in `tests/a11y/` are named in the guard, so a fifth fails until it is added — undo: allow the ending there.
**Assumption:** VH-269.A5 — the proof opens Playwright's Chromium in the gate, as Name Graphics' tests do; GitHub's gate installs it before this folder's — undo: keep the journey alone.
**Supersedes:** none
**Deferred:** VH-269

## 2026-12-25 — VH-250 — Step 10 puts Knip in the gate, with the real entries named

**Decision:** `npm run check` now runs `npm run deadcode`, and `knip.json` names the entries Knip cannot find for itself: the React entry, the workers, the service worker, each spike page's script, the acceptance page's, and the scripts run by hand. Because a file, an export or a dependency nothing uses then fails before it lands.
**Rationale:** The starter's list named files the Finisher never had, so 19 live files were called dead. With the real entries no file is dead; 38 exports and types nothing outside their file reads lost `export` or went, and nothing a person sees changes. Names read by a script that loads a file by its path were searched for first: two exports in `src/config/cards.ts` are read that way alone. What makes each entry real, the counts and the proof by two faults are in `project/items/VH-250.md`.
**Assumption:** VH-250.A20 — the page, the gate's own scripts and this folder's tests are not listed, since Knip finds them from `index.html`, `package.json` and Vitest's list and calls a line for the page and the scripts redundant; the shared tests in Vitest's list lie outside this folder, where Knip does not look — undo: add them to `entry` in `knip.json`.
**Assumption:** VH-250.A21 — `CLOSING_WORDS_PX` and `CLOSING_WORDS_WIPE_FEATHER_EM` are kept from Knip by a `@public` tag on each, not by an ignore for the whole of `src/config/cards.ts`: `scripts/build-branding.mjs` reads both — undo: take the tags out, once the script imports them.
**Assumption:** VH-250.A22 — five packages are in `ignoreDependencies`, each used where Knip cannot see: `@ibm/plex` by a path in `vite.config.ts` for Carbon's Sass, `@types/prop-types` by Carbon React's own types, `axe-core` and `@guidepup/guidepup` by name in `tools/a11y-run.mjs` and `tools/a11y-vo.mjs`, `@guidepup/setup` by the command in `docs/extended.md` — undo: take a name out of the list and Knip reports it.
**Assumption:** VH-250.A23 — `ffmpeg`, `ffprobe` and `osascript` are in `ignoreBinaries`: programs of the maintainer's Mac that the branding scripts and the media check call, in no package — undo: take a name out of the list.
**Assumption:** VH-250.A24 — Knip's Playwright plugin stays off, as the starter set it, and `tests/a11y/` and `tools/` are entries whole: all but `tests/a11y/project.mjs`, which is this tool's, are the accessibility pack's and pm-skills' files, so an unused export in them, such as `parseShadows` in `tests/a11y/contrast.mjs`, is not this tool's to mend — undo: name their entries one by one.
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-25 — VH-262 — The problem report's text, link and browser line come from the shared code, word for word as before

**Decision:** The report's text, its email link and its browser line are `../shared/core/problem-report.ts`'s, and the statement's sentences are cut by `../shared/core/message-parts.ts`; the Finisher's copies are deleted. A report reads as it did but for a broken half of a character pair, which is now replaced. Because Name Graphics' report and this one are then the same code.
**Rationale:** `src/core/interface/report-as-sent.test.ts` was written and passed on the old code first; at the switch only its lines that call the code changed, and a twentieth case was added for the broken half. What an error line says stays the Finisher's own: the shared `describeUncaught` adds "at an unknown place" to one with no place, which would change the report. The dialog, its words and `index.html` are untouched, so what a person sees is the same. Eleven test cases went, each with every assertion it made in a shared test, and 20 came; the item file lists them. Digest rules applied: house-conventions, reuse before a new copy and minimal change; jsdoc 1.
**Assumption:** VH-262.A2 — VH-262.A1, of the entry "Every log call gives a caught error by `errorKind`", is settled the other way, the rest of that entry standing: no script is named to the error capture, so an uncaught error keeps its kind and no place, as the item's promise of the same report asks — undo: take wish VH-262.4.
**Assumption:** VH-262.A3 — the line that heads the log is given to the shared link as `FEEDBACK_HEADINGS`, from the file that writes it — undo: write it at the call in `src/main.ts`.
**Supersedes:** none
**Deferred:** VH-262

## 2026-12-25 — VH-267 — Vitest runs a TSX test outside `src/` as well

**Decision:** The Finisher's Vitest list takes `.test.ts` and `.test.tsx` alike in `test/`, `src/`, `tests/`, `../shared/core/` and `../shared/media/`, and `test/typescript-projects.test.ts` fails on a test file with either ending anywhere else in this folder. Because a failing `test/example.test.tsx` passed the type check and was never run.
**Rationale:** VH-250's step 9 gave the tests project both endings and the list took the second for `src/` alone; Codex's cross-lane read of 25 December found it (finding 6). The mend only adds: every pattern the list had is still in it, and the same 153 files run before and after, since no file in the added places exists yet. The test reads the list from `vite.config.ts` itself and asks it of the files git lists here, new ones too, not of a project's list, since the type check also follows an import to a file no project names. Only a file git ignores is passed by, and no commit carries one unless it is forced in, when git lists it. The test cannot speak for itself: a list without `test/` would drop this test with the rest, as it would have before. The accessibility pack's own files end `.spec.ts` and stay Playwright's.
**Assumption:** VH-267.A1 — all of `tests/` is on the list, `tests/a11y/` with it, since the type check can read a test there and Playwright is told its files by name — undo: take its line from `include` in `vite.config.ts` and its two names from the test's folders; a test file put there is then refused.
**Assumption:** VH-267.A2 — the two shared folders take `.test.tsx` here as well, though the finding names `test/` alone and neither has such a file — undo: give their two lines in `vite.config.ts` back `.test.ts`, and take their names from the test's folders; a `.test.tsx` file there is then refused.
**Supersedes:** none
**Deferred:** none

## 2026-12-25 — VH-268 — The accessibility helper takes the parent's two mends

**Decision:** `tests/a11y/helpers.ts` takes the parent's correction, byte for byte: a page whose links, buttons and choices never let Tab leave it fails, but for a dialog, and each radio option the arrows reach has its focus looked at. Because the four copies are one file, and each fault passed here too.
**Rationale:** The parent's 2026-12-25, UVT-54, has the two faults and the tests, which drive this copy too and fail if it differs. What the helper still misjudges, three working pages it refuses among them, none of them here, is the parent's wishes UVT-54.1 to UVT-54.5.

- Migration edit: tests/a11y/helpers.ts — re-applied — 2.1.2's held first stop and the focus of each radio option (UVT-54), beside UVT-50's; the parent's wish UVT-50.1 lists each for the pack

**Supersedes:** none
**Deferred:** none

## 2026-12-25 — VH-266 — A time within rounding of the video's end is the end

**Decision:** The trim step takes a typed time up to `TRIM_ROUNDING_SECONDS`, 1e-9, past the video's length as the end itself. The boundaries' source check refuses any mention of Vitest's `importActual` or `importMock` but an outright call with a name written out, and reads every shared file the cruiser finds the Finisher reaches, and `test/`, where neither is allowed at all. Because a correct end was refused, and a forbidden import could pass the gate.
**Rationale:** Codex's audit of 25 December found all three; nothing on `main` had either forbidden import. `1:40.02` is read as 60 + 40.02, 100.02000000000001. The audit's own mend, one decimal converted once, was built first, and Codex's read of it found two correct entries it newly refused: an end in a Matroska file whose clock makes the length fall short by a digit, and a cut exactly three seconds long. An allowance beside the comparison mends the first and leaves the second as it was. It does not reopen the refusal of `2:10.44` on a video of 130.4 seconds: a billionth of a second is finer than anyone types. A glob in a shared file is refused where it stands, so a file reached only through one needs no reading. The cruiser reads `src/` alone, so Codex found that a test in `test/` could name another tool even in an outright call; none there uses either import. What is left is wishes VH-266.1 to VH-266.4.
**Assumption:** VH-266.A1 — the allowance is 1e-9 seconds, the figure the step already used for the end as the field shows it — undo: change `TRIM_ROUNDING_SECONDS` in `src/config/trim.ts`.
**Supersedes:** none
**Deferred:** VH-266

## 2026-12-25 — VH-250 — Step 9 checks the app and the tests as projects of their own

**Decision:** `tsconfig.app.json` checks `src/` without its tests on the root's app layer, and `tsconfig.test.json` checks the tests, their helpers and `vite.config.ts` on its tests layer; both read `src/config/edition-define.d.ts`, and `npm run typecheck` runs both. Because Node's names, and a worker's own, in the page's code then fail before they land.
**Rationale:** The folder project gives every file the page's, the worker's and Node's names at once, so it let any of them pass anywhere. The app layer found one, the worker's `self.fonts` in `src/adapters/title-card-frame.ts`: a declaration in that file now says what it uses, and the compiled code is the same. The folder project reads every file but the accessibility harness, so the check that none is left out could not see one missing from the app project: `test/typescript-projects.test.ts` holds each project's list to the disk. The base skips declaration files, where a name the compiler does not know turns to `any`; Mediabunny's do not pass on these layers, so that test checks the Finisher's own. Vitest now runs a `.test.tsx` file too, as the tests project reads one. `tsconfig.json` stays for ESLint, editors and the workers, and the builds run it as before.
**Assumption:** VH-250.A19 — the three worker entries are left out of the app project's list, though the estimate page's import of its worker's message types brings that one in, held to the page's names as well until step 18 — undo: take the three lines from `exclude` in `tsconfig.app.json` and mend what it then refuses.
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-25 — VH-265 — The accessibility helper takes the parent's last corrections

**Decision:** `tests/a11y/helpers.ts` takes the parent's stage 2, byte for byte: the Tab walk counts an open modal dialog's controls alone and a radio group as one stop, and every wrapped link is asked what WCAG 2.2 asks. Because the owner's "Yes, correct those too" of 2026-12-24 is for all four copies.
**Rationale:** The parent's 2026-12-25, UVT-50, has his words, what is counted and the tests, which drive this copy too and fail if it differs. The baseline of 2026-11-27 is stale for 2.1.1 in the feedback dialog's three states and those with radio groups; it stays as the record of its day.

- Migration edit: tests/a11y/helpers.ts — re-applied — 2.4.13's measure of a wrapped link and 2.1.1's count of a modal dialog and a radio group, on the owner's words of 2026-12-24 and 2026-12-25 (UVT-50); the parent's wish UVT-50.1 lists each for the pack

**Supersedes:** none
**Deferred:** none

## 2026-12-24 — VH-264 — He keeps the statements' new date and the three boundary choices

**Decision:** At 23:08 in the chat "Questions needing answers": asked whether the statements' "last updated" date of 24 December is right, "Yes, 24 December"; asked whether to keep eight small choices, three of them about which parts of the Finisher's code may use which others, "Keep them all". VH-264.A1 and VH-250.A16, A17 and A18 stand. Because, as he was told, the statements did change that day, and each choice has a note on how to change it back.
**Rationale:** Recorded under PLAN-41; the parent's 2026-12-24 — PLAN-40 gives the question on the eight whole. The date's, whole: "When the sentence in the Finisher's two accessibility statements was corrected, the builder also changed their "last updated" dates to 24 December 2026. You were only asked about the sentence. Is the new date right?" He answered "Yes, 24 December (Recommended)", told of it: "The statements did change that day, so the date is accurate." The other was "No, put the old dates back". He was told what the boundary choices are about, not each one's wording. VH-264.A1 stood only in VH-264's Notes, where the checker does not look, so it is written here to be named.
**Assumption:** VH-264.A1 — both statements' last updated date moves to 2026-12-24, as VH-254 moved it for a changed address, though the owner was asked only about the sentence — undo: put back 2026-12-02 and 2026-12-04 in `src/config/accessibility.ts`.
**Reviewed:** VH-250.A16, VH-250.A17, VH-250.A18, VH-264.A1
**Supersedes:** none
**Deferred:** none

## 2026-12-24 — VH-265 — The focus check measures a wrapped link as the parent's does

**Decision:** `tests/a11y/helpers.ts` takes the parent's correction of what 2.4.13 asks of a link over several lines, byte for byte. Because the owner's "Yes, correct the test" of 2026-12-24 is for all four copies.
**Rationale:** The parent's 2026-12-24, UVT-50, has his words, the measure and its tests, which drive this copy too and fail if it differs.

- Migration edit: tests/a11y/helpers.ts — re-applied — 2.4.13's measure of a link that wraps, corrected on the owner's word of 2026-12-24 (UVT-50); the pack's own measures the box round all its lines

**Supersedes:** none
**Deferred:** none

## 2026-12-24 — VH-250 — He keeps the four choices about where its code and tests stand

**Decision:** At 21:53 in the chat "Questions needing answers": asked whether to keep ten small behind-the-scenes choices the builders made, six of them about where code and tests are kept, "Keep them all". This ledger's four stand: VH-250.A7, A8, A10 and A12. Because, as he was told, none changes how the tools look and each is recorded with a way to undo it.
**Rationale:** Recorded under PLAN-38; the parent's 2026-12-24 — PLAN-37 gives the question and the choices whole. He was told what the group is about, not each choice's wording. A12 names `src/media/save.ts`, which step 7 has since moved to `src/adapters/save.ts`; its undo still applies.
**Reviewed:** VH-250.A7, VH-250.A8, VH-250.A10, VH-250.A12
**Supersedes:** none
**Deferred:** none

## 2026-12-24 — VH-262 — Every log call gives a caught error by `errorKind`, and a test reads them all

**Decision:** A log call in `src/` gives a caught error only as `errorKind(cause)`, or by a code from the tool's own closed lists; `src/adapters/caught-errors.test.ts` reads every call and fails on any other. Because the page's calls cannot be run in Node, and one new line that kept the words would put them back in a report.
**Rationale:** The test follows names within a file, not types: a caught error passed to a function under another name is not seen. The logger's own copy (UVT-42) is the second guard, for an error object handed to it whole. The page still shows an error's words where it did.
**Assumption:** VH-262.A1 — no script is named to the error capture yet, so an uncaught error is kept with its kind and no place; commit 2 names them, with the shared report that prints the place — undo: call `nameOwnScripts` in `src/main.ts`.
**Supersedes:** none
**Deferred:** VH-262

## 2026-12-24 — VH-250 — Step 8 puts the import boundaries in the gate

**Decision:** `npm run check` now runs `npm run boundaries`. The core is `src/config/`, `src/audio/`, `src/core/` and `src/i18n/` as one area, which may import `../shared/core/` and the Finisher's four language tables. An adapter may also import `../shared/media/` and Mediabunny; what draws the page may import the core, React and Carbon. Because an import that crosses the areas then fails before it lands.
**Rationale:** The lists are the imports the code has today, so nothing in `src/` changed. Packages are listed for each area: with the pack's one list, letting the adapters use Mediabunny would have let the core use it. `test/boundaries.test.ts` runs the same command over a small made tree, where legal imports pass and each rule reports a fault made by hand; it also refuses, in the source, the forms of import the command cannot see. The shared page kit, `../shared/ui/`, joins the interface's list when VH-251 first imports it.
**Assumption:** VH-250.A16 — `../shared/core/` is allowed whole, where the item's criterion names its modules one by one: the core's type check already refuses a file there that names the browser — undo: list the modules in `.dependency-cruiser.cjs`
**Assumption:** VH-250.A17 — `src/ui/` may not import an adapter, as today; `src/main.ts` hands it what it needs — undo: add the adapters to that rule's list, in VH-251 if the rebuild needs it
**Assumption:** VH-250.A18 — `src/offline/` is held as an adapter until UVT-35 moves it — undo: give it a rule of its own
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-24 — VH-250 — Step 7 gives the Finisher its own core, adapters and interface

**Decision:** `src/core/` holds what the Finisher decides on plain values, `src/core/interface/` what its page says, `src/adapters/` what names the browser, Mediabunny or a worker, and `src/ui/` what draws the page; `src/media/` and `src/workers/` are gone. The core project checks `src/config/`, `src/audio/`, `src/core/` and `src/i18n/` on ES libraries alone. Because the rebuilt interface can then use the same decisions and words.
**Rationale:** Moves only: of 1,277 distinct top-level statements in `src/`, imports aside, 1,260 are the same text, and the rest change a path, a type or how the report's removal marker arrives. Every test case moved with its code. The core may read four files outside itself and `../shared/core/`: the Finisher's generated language tables, each by name. `src/offline/` waits for UVT-35. A file that both says and draws is split under one name: its words in `src/core/interface/`, its drawing in `src/ui/`.
**Assumption:** VH-250.A13 — the closing's place on the timeline, the time estimate, the card's release check and the pre-flight summary's type go to `src/core/` with the parts the plan named, being pure — undo: move each back beside its caller.
**Assumption:** VH-250.A14 — `src/i18n/` keeps its path as a core area, as `src/config/` and `src/audio/` do; its binder goes to `src/ui/` and the page's remembered language to `src/adapters/` — undo: move the two back and leave them out of the core project by name.
**Assumption:** VH-250.A15 — the problem report's words are given `redact()`'s marker by the page, since `../shared/core/redact.ts` names the browser — undo: import it again once that file reads cleanly in a core.
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-24 — VH-250 — Step 7 starts before the statement page's old test declarations are mended

**Decision:** At 15:04 in the chat "Questions needing answers": 7 of the 15 accessibility tests on the statement page fail in the staff edition; should the one from an out-of-date expected copy of the page (wish VH-129.5) be mended before VH-250's step 7? "No, start the next step". Because, as he was told, these tests are not in the check that guards main, so nothing is blocked.
**Rationale:** Recorded under PLAN-33; the parent's PLAN-32 says where the choice was read. He was told that the chat that ran the tests found nothing linking the failures to that day's change, that the other six would remain either way, and that any faults in the page itself are due to be mended in the rebuild (VH-251); the other choice was to mend the copy first, one failure fewer and the step later. VH-264's lane note, on dff9acbb, reads the other six as kinds already in the baseline of 27 November, reduced motion and focus matched in detail and the other four not state by state. VH-129.5 stays a wish.
**Supersedes:** none
**Deferred:** VH-251

## 2026-12-24 — VH-264 — Opened: the statement says only what is true today of the Chinese and Malay

**Decision:** At 10:16 in the chat "Questions needing answers": the public statement says "We are asking colleagues who speak each language to check them"; may it be changed to say only what is true today? "Yes, correct it". VH-264 carries it. Because he has not chosen anyone yet.
**Rationale:** Recorded under PLAN-30. He was told it would say something like "No one who speaks them has checked them yet, so some words may be wrong.", and change back once colleagues are asked. Both editions, all three languages: `src/i18n/en-GB.ts`, `index.html` and the parent's register. Wish VH-250.3 is promoted to VH-264; the parent's wish PLAN-29.1 holds the drafts. The wait for VH-250's step 6b is the sprint lead's ordering, not his.
**Supersedes:** none
**Deferred:** VH-264

## 2026-12-24 — VH-263 — If a try confirms Chrome empties the file, the Save box stays and the promise is reworded

**Decision:** At 10:16 in the chat "Questions needing answers": should a test on a copy confirm that Chrome's Save box empties an original picked there before the Finisher can stop it, "Keep the box, reword": people still choose where to save, and the page's promise that the original is never changed is reworded to warn against saving over it. Because people can then still choose where to save.
**Rationale:** Recorded under PLAN-30. He was told that this comes from reading Chrome's code and that nobody has tried it. The test on a copy remains outstanding (the chat's 09:26 reply asked him to try it); the rewording depends on its confirming. The other choices were the Downloads folder only, or choosing a folder with the name checked first, safer but more to build. A signed line the rewording touches is his to land. Wish VH-263.1 carries it, and the parent's UVT-45.1 cites this.
**Supersedes:** none
**Deferred:** VH-263

## 2026-12-24 — VH-250 — The picture's frame-by-frame allowance is accepted, and he watches one recording

**Decision:** At 10:17 in the chat "Questions needing answers": the moved video code's picture was compared frame by frame with a 3 dB allowance, three test videos passing only because of it, sound and timing still matching exactly: "Accept, and I'll watch one": he puts one real recording through the Finisher after the push and watches it. Because the Mac's encoder gives slightly different picture data every time, even with unchanged code.
**Rationale:** Recorded under PLAN-30. The other choice was to prove it exactly first, with an encoder that repeats itself: stricter, but more test time on his Mac. His watch is wish VH-250.7.
**Reviewed:** VH-250.A9
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-24 — VH-251 — While it is rebuilt, fixes only; with no script, the name and a sentence; Carbon's look

**Decision:** At 02:15 in the chat "Questions needing answers": while the new Finisher is built, today's takes fixes only, with no new features ("Yes, fixes only"); a page that cannot run its script may show only the tool's name and one sentence ("Yes, name and sentence"); the buttons, fields and menus may take Carbon's look, keeping the same words, order and University colours ("Yes, Carbon's look"). Because nothing then has to be built twice, and the tool cannot work without its script.
**Rationale:** Recorded under PLAN-27; the parent's PLAN-26 says where the choices were read. He was told that new features wait for the rebuilt version, about 20 commits of work; and that Carbon's look matches Name Graphics and uses ready-made parts, its shapes and spacing a little different from today's.
**Supersedes:** none
**Deferred:** VH-251

## 2026-12-24 — VH-241 — The "Report a problem" box stays near the top of a wide window

**Decision:** At 09:23 in the chat "Questions needing answers": the box now sits near the top of a wide window; keep it there? "Keep it at the top". Because nothing then jumps when its details open.
**Rationale:** Recorded under PLAN-27; the parent's PLAN-26 says where the choices were read. The other choice was to centre it again, which looks more balanced but jumps upwards when the details open. This answers VH-241's open question; there is nothing to build.
**Supersedes:** none
**Deferred:** none

## 2026-12-24 — VH-247 — The editions' and register's milestone stays open for an attended accessibility run

**Decision:** At 09:23 in the chat "Questions needing answers": asked about the two finished milestones still open for want of an attended accessibility run, "Keep open for the runs": the Finisher's closes at its next attended run. Because it asks no extra work now.
**Rationale:** Recorded under PLAN-27; the parent's PLAN-26 says where the choices were read. He was told that each closes at its tool's next attended run, that the Finisher's cannot run properly until it is rebuilt, and that closing by exception would have the record say they closed without the run. Name Graphics' half is in its ledger.
**Supersedes:** none
**Deferred:** VH-252

## 2026-12-24 — VH-262 — The log keeps a caught error's kind alone

**Decision:** At 09:25 in the chat "Questions needing answers": when something goes wrong, may the log keep only the kind of error, not the error's own words? "Yes, kind only". Because those words can contain something a person typed, which would then end up in a problem report.
**Rationale:** Recorded under PLAN-27; the parent's PLAN-26 says where the choices were read. The cost he was told of: less detail when working out a fault. This answers VH-262's open question, so its first commit may start beside the parent's UVT-42.
**Supersedes:** none
**Deferred:** VH-262

## 2026-12-24 — VH-250 — Step 6b stores and saves through the shared code, under the names a browser already files the Finisher's jobs by

**Decision:** The Finisher uses UVT-34's working store, retained results, cancellation, wake lock, watchdog and save, and its own copies are deleted. The store's folder and lock names, fixed until now in `opfs.ts`, are in `src/config/job-store.ts`, unchanged. `src/media/save.ts` keeps the finished file's name and what the file picker is told.
**Rationale:** Two tabs may run two releases at once, so a changed lock name would let one tab's sweep delete the other's running job, and a changed folder would strand what a person has stored. A test now holds both names and another checks that the worker passes them. The picker's words are read as Save is pressed, as before, so a change of language still counts. The save's mend (VH-263) is the shared code's UVT-45, its five cases held in the shared suite.
**Assumption:** VH-250.A12 — `pickerSettings()` in `src/media/save.ts` joins the picker's words to its ten-second limit, so that a test can read what the page passes — undo: write both at the call in `src/main.ts`.
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-24 — VH-250 — Step 6a uses the shared encoders with the Finisher's settings

**Decision:** On the sprint lead's word, step 6 splits into 6a for encoding and 6b for storing and saving. The Finisher uses UVT-34's encoders, probes, capability checks, verdict and clip handling. Its settings stay in `src/config/` so the probe and the job ask for the same encoding.
**Rationale:** Pre-flight and the encoder take the codec string from the same function. Planning and encoding use the same sound settings. The shared delay probe times the returned sound at its decoded rate and reuses the result only if the output rate and probe settings also match. The Finisher asks for the same rate throughout. Two drawing errors read differently in the shared code. The worker logs them and the problem report shows a person the recent log, so `src/adapters/branding-error.ts` gives them back the Finisher's words. The cases kept here check the Finisher's numbers (VH-250.A8).
**Assumption:** VH-250.A10 — the delay probe takes its sample rate from `OUTPUT_SAMPLE_RATE` so the rate is stated once — undo: give the probe an independent rate in `src/config/audio.ts`.
**Assumption:** VH-250.A11 — those two errors are recognised by the shared code's exact words, and a test raises each from the shared code itself — undo: let the shared code take the words from its caller, or drop the adapter if VH-262 keeps no error's words in the log.
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-24 — VH-263 — A save neither writes to nor removes a file it could not read

**Decision:** In `src/media/save.ts`, only `NotFoundError` means nothing is at the chosen destination. Any other failure to read it ends the save there before anything is written, so the file is neither written to nor removed; the result goes by the download route, or the save is cancelled if the person stopped it or the browser reported the read as aborted. Because a file that cannot be read cannot be told from one the person has, nor from the source file.

**Rationale:** The save took every failed read as "nothing there", so stopping it removed the file, and the check that refuses the source file let it through. Writing to the file and only leaving out the removal was set aside: the source is never modified (the Finisher's rules), and the check that refuses the source needs the read. The download route is the one a failed picker already takes, so no word on the page is new. The cost: an empty file the picker made and could not then read is left behind, beside the download. It does not cover a file the save picker has already emptied, which is wish VH-263.1, the owner's to choose. The parent's UVT-45 mends the shared copy the same way, in the same push, so VH-250's step 6 switches like for like.

**Assumption:** VH-263.A1 — opened from wish UVT-34.1 on the owner's go-wide word of 2026-12-24, without his own word for it — undo: revert the item's commits and restore the wish

**Supersedes:** none

**Deferred:** none

## 2026-12-24 — VH-250 — Step 5 reads and times video through the shared code, on the Finisher's own settings

**Decision:** The Finisher reads a file, its kept part, its early end, its picture type and its held frame through the parent's UVT-33 code, and its copies are deleted. Every number and word it passes stays in `src/config/`. The formats are named once, in `src/adapters/source-file.ts`. The core check now reads `src/audio/warnings.ts` and refuses anything from a package.
**Rationale:** One place opens a file because a reader that accepts more than the job can process would pass a file at inspection and fail it later. That place is an adapter: the formats are Mediabunny's own objects, `src/config/` is core and may not import Mediabunny, and `shared/` may not know one tool's list. Step 6 follows the same route: a plain number or word goes in `src/config/`, and an adapter joins it to whatever needs a Mediabunny or browser object. All callers of `CancelledError` move in this commit: with two classes of the name a cancelled job is reported as failed, and a worker test now holds that. `KeptSilence` has a file of its own so the warnings no longer reach Mediabunny. The core test pays wish VH-250.2. The files, the counts and the proof are in `project/items/VH-250.md`.
**Assumption:** VH-250.A7 — the accepted formats stay out of `src/config/`, since they are Mediabunny's own objects and the core may not import it — undo: name the formats as words in config and turn them into Mediabunny's in the adapter.
**Assumption:** VH-250.A8 — a Finisher test on a shared rule passes the Finisher's settings through a one-line function at its top, so each case kept reads as it did — undo: pass the settings in each call.
**Assumption:** VH-250.A9 — the picture is no longer proved byte for byte, as the plan had it, because two browser runs of unchanged code give different picture bytes; it is compared frame by frame, as PSNR in dB, against the variation between runs of unchanged code, with a one-frame shift as the control that must show; a video passes if one run matches unchanged code in every frame, or is within 3 dB of its lowest figures, the sprint lead's standard, by which three videos pass that fail the narrower rule written first; the sound and every frame's time are still proved exactly — undo: run both sides through an encoder that repeats itself, such as Chrome's software one, and compare the bytes.
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-24 — VH-250 — Step 4 takes the sound engine and output check from the shared core

**Decision:** The Finisher uses the parent's UVT-32 code with its own settings from `src/config/audio.ts`. The two meter wrappers supply the clipping level so the EBU harness keeps its calls. The shared tests cover the algorithms and the Finisher's tests still exercise its numbers.
**Rationale:** The job must use the same ceiling during gain solving and encoding. A remake widens only the loudness tolerance. The tests keep the seven recordings, VH-106, both 120-second drifts and the consistent recording. The shared high-pass tests use 80 Hz, so all four 60 Hz cases stay. Landing waits for the owner's protected-path wording and goes with UVT-32 (2026-12-24).
**Assumption:** VH-250.A5 — `audioChainSettings` in config supplies the filter, compressor and limiter together and changes the ceiling only when given one — undo: pass the three settings separately at each construction.
**Assumption:** VH-250.A6 — the worker, acceptance run, real-file probe and tests share `OUTPUT_AUDIO_TARGET` in config to keep the file's ceiling distinct from the limiter's — undo: pair the same two constants at each call.
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-24 — VH-261 — The plan: the Finisher reads the shared language code in two stages, landed with the parent's UVT-37, the page's key still bound in one tested place

**Decision:** The Finisher deletes its own language compiler, `Intl` writers, language names, switcher segments and remembered-language routines, and reads `../shared/core/language/` where each is used; `src/i18n/preference.ts` stays only to join the shared routines to the page's key.
**Rationale:** A wish becomes an item on the owner's word of 2026-12-24, relayed by the sprint's lead: a wish may "when it finishes or protects work I have already approved", and VH-250's steps 10 and 11 wait for this one. Wish VH-254.2 would have had `src/main.ts` pass the key itself; no test runs that file, so a wrong key there would lose a remembered language with every check green, where the short file kept has a test. The names are read from the shared file, not passed on by `src/config/languages.ts`, as VH-260 settled for the key and as Name Graphics does. That file may now import a type: VH-260 kept it free of imports only for the root's comparison test, which UVT-37 retires. The files and the proofs are in `project/items/VH-261.md`.
**Assumption:** VH-261.A1 — `src/i18n/preference.ts` is kept as that join, where the wish deletes it — undo: pass the key at `src/main.ts`'s two calls and delete the file and its test.
**Supersedes:** none
**Deferred:** VH-261

## 2026-12-24 — VH-250 — Step 3 checks the core with ES libraries alone

**Decision:** `npm run typecheck` first checks `src/config/` and `src/audio/` without browser or Node types, so a reference to either fails there. The page resolves the branding base in an adapter and the wider project still checks the tests and `src/audio/warnings.ts`.
**Rationale:** Until step 5, importing `KeptSilence` and `Shortfall` in the core would bring in Mediabunny's browser declarations and hide errors across the project. The app still reads `__EDITION__` directly so Vite can remove staff words from the student edition.
**Assumption:** VH-250.A1 — `src/config/` and `src/i18n/` keep their paths as core areas because the parent's checks and translation scripts read files there by name — undo: change those paths in a parent item first, then move the files.
**Assumption:** VH-250.A2 — the core declares `__EDITION__` as a build constant shared with the app — undo: return the declaration to `src/vite-env.d.ts`.
**Assumption:** VH-250.A3 — the core describes the encoder settings it supplies in `OutputEncoderConfig` — undo: return `VideoEncoderConfig` again and take `presets.ts` out of the core.
**Assumption:** VH-250.A4 — the 2026-12-24 proposal in `project/items/VH-250.md` sets out steps 4 to 7, step 19 and the folders for steps 11 to 17 from UVT-29's map and the imports after VH-260 — undo: revise the table there.
**Supersedes:** none
**Deferred:** VH-250

## 2026-12-24 — VH-260 — The Finisher reads the University's brand and the language key from `../shared/`, in three stages, and keeps no copy

**Decision:** The colours, then the logo with Lora and its licence, then the language key are read from `../shared/brand/uon/` and `../shared/core/language-preference.ts`, each of this tool's copies deleted as its readers switch, so the brand is changed in one place. The logo and the font are still found by name at build time, as VH-92 has it, and from stage 2 a test fails when either is missing.
**Rationale:** PLAN-21, on the owner's yes. Stage 1 lands straight after the parent's UVT-27, which replaced the comparison of the two copies with fixed digests. The four builds are compared file by file at each stage (the item's Notes). The key is imported where it is used, not passed on from `src/config/languages.ts`, which must import nothing: the root's `scripts/shared-language.test.mjs` loads it in Node.
**Supersedes:** none
**Deferred:** none

## 2026-12-24 — PLAN-21 — The Finisher on the shared base: its brand from `shared/` first, VH-250 after the engine's map

**Decision:** The Finisher's shared-code work resumes: it takes the University's brand and the language key from `shared/` (VH-260); VH-250 resumes at step 3 after Name Graphics' VNG-6 and the parent's UVT-29, so each general file moves once, into `shared/`; the protected sound files may move there, the EBU harness re-run and unweakened — on the owner's answers in the parent's PLAN-20. The signed wording of this ledger's rules waits on the branch `owner-PLAN-20-1` for the owner to land; until then today's signed rules hold.
**Rationale:** The parent's PLAN-20 holds the owner's words, the evidence and the order across the ledgers. Of PLAN-15 only the resuming point changes; its editions shipped. This also ends the pause on shared-code work in VH-256's entry (2026-12-09), set because "other chats are focusing on this". Wish VH-254.1 is promoted to VH-260.
**Supersedes:** 2026-11-30 — PLAN-15 — VH-129, the staff and student editions, comes before the rebuild: Phase 12 waits with VH-250 at step 2 of 19
**Deferred:** VH-250

## 2026-12-23 — REFRESH-517 — The project takes pm-skills 5.1.7 by the refresh route: two files replaced, the JSDoc type check kept as the project's own

**Decision:** The project runs pm-skills 5.1.7, build ca80af0, from 5.1.6 (9da1a07) by the release's refresh route: the intake verb and the stamp replaced; the project's own files, its JSDoc type check and digest among them, and settings kept. The JSDoc type check's upkeep is now the project's. Because the owner asked for it on 2026-12-23.

**Rationale:** The owner's words of 2026-12-23: "then upgrade all projects". The route: 5.1.7's Upgrade action 1, from a clone of canon at ca80af0 outside the repository. The tool's own line: "written: 2 replaced (tools/VERSION, verbs/intake.md)". It kept tests/a11y/tsconfig.json and tools/jsdoc-ratchet.mjs by their lines of 2026-12-02 and "project/model-policy.md: the project's own policy, kept as it is", merged and refused none, and wrote nothing under project/. What 5.1.7 changes: the intake verb now offers a house digest for doc comments in JavaScript and TypeScript, and the product's JSDoc type check is retired. The Finisher has TypeScript source and `.mjs` scripts of its own. This ledger adopted the type check and the earlier digest, and keeps all of it as its own files, unchanged: the ratchet `tools/jsdoc-ratchet.mjs`, byte for byte as before the refresh, `tsconfig.jsdoc.json`, the baseline `project/jsdoc-baseline.json`, its step in `npm run typecheck`, run by the root's `scripts/jsdoc-ratchet.mjs`, the profile's lines and the digest `project/digests/jsdoc.md`. Their upkeep is now the project's: pm-skills ships no later copy, the last being at its tag v5.1.6. Taking the new digest would be the owner's decision, not made by this item. This gate decides on files, as REFRESH-515's entry says, so a landing here may stand on the close's recorded run. This refresh changes no settings. The three installations take 5.1.7 on one branch, one set of commits per ledger, the root's and Name Graphics' REFRESH-517 the other two, since the rules file keeps the three on one version. Rollback: as REFRESH-516's entry says, `git revert --no-commit` of each ledger's refresh commit, each in a commit titled with that ledger's ID.

**Supersedes:** 2026-12-17 — REFRESH-516 — The project takes pm-skills 5.1.6 by the refresh route: twelve files replaced, the record kept

**Deferred:** none

## 2026-12-17 — REFRESH-516 — The project takes pm-skills 5.1.6 by the refresh route: twelve files replaced, the record kept

**Decision:** The project runs pm-skills 5.1.6, build 9da1a07, from 5.1.5 (036fc63) by the release's refresh route: seven tools, four verbs and the stamp replaced; the project's own files, its model policy and settings kept. Because the owner asked for it on 2026-12-17.

**Rationale:** The owner's words of 2026-12-17: "when 5.1.6  is ready, roll out to all projects, using opus with high effort". The route: 5.1.6's Upgrade action 1, from a clone of canon at the tag v5.1.6 outside the repository. The tool's own line: "written: 12 replaced (tools/VERSION, tools/brief.mjs, tools/drive.mjs, tools/harness.mjs, tools/land.mjs, tools/lanes.mjs, tools/migrate.mjs, tools/run.mjs, verbs/close.md, verbs/drive.md, verbs/intake.md, verbs/plan.md)". It kept tests/a11y/tsconfig.json and tools/jsdoc-ratchet.mjs by their lines of 2026-12-02 and "project/model-policy.md: the project's own policy, kept as it is", merged and refused none, and wrote nothing under project/. What 5.1.6 changes here: a commit landed by `tools/land.mjs` carries a Cost paragraph the tool writes (ITEM-COST); where two closes meet only in this ledger's `decisions.md` or `trajectory.md`, `land.mjs check` joins them by union (RECORD-UNION), which needs Git 2.38 and no `pre-merge-commit`, `prepare-commit-msg` or `commit-msg` hook: the repository has no `.githooks/` or `.husky/` and no `core.hooksPath`, a checkout's own `.git/hooks` being its owner's to check, and both files are ordinary (100644); an item line that carries a `— step:` tag is routed to the policy's row for that step (MODEL-ROUTING), and untagged lines, all of today's, work as before; the runner's `--drive` is off unless asked and not yet proven (DRIVE-UNATTENDED); new Claude settings deny `gh`, `git fetch`, `git pull` and a push only where the profile's Network and Push lines call for it (PUSH-OPEN). This refresh changes no settings; any settings step is the owner's and is handed to him separately at the end of the round. This gate decides on files, as REFRESH-515's entry says, so a landing here may stand on the close's recorded run. The three installations take 5.1.6 by three pull requests, one per ledger, the root's and Name Graphics' REFRESH-516 the other two; the rules file's one version for all three holds once all three are merged. No hook, setting or signed file changes. Rollback: revert the refresh commit by `git revert --no-commit` and a commit titled with this ledger's ID, since a plain `git revert` titles it `Revert …`, which the root's commit-ID check refuses; the other two installations' refresh commits are reverted the same way, each in its own ledger's commit, since the rules file keeps the three on one version.

**Supersedes:** 2026-12-12 — REFRESH-515 — The project takes pm-skills 5.1.5 by the refresh route: five files replaced, the record kept

**Deferred:** none

## 2026-12-13 — VH-259 — Shipped: the specification caught up with the two editions, Other video's plain card and the peak remake, on the owner's approval

**Decision:** `docs/01-specification.md` takes the owner-approved draft `reviews/2026-12-13/spec-catch-up-draft.md` word for word. The ten edits span §1, §2, §4.1 twice, §4.2, §5.2 step 6, §9.1 three times and §13 criterion 2, and retire the wish lines VH-129.6, VH-257.1 and VH-255.2. `project/rules.md`'s budget for the specification rises from 8,200 to 8,500 words, for 8,439 now; this supersedes VH-206's decision in its 8,200-word cap only.

**Rationale:** The owner's words in chat on 2026-12-13, whole, in answer to "Are the 10 specification changes in the draft approved, and should I raise the word limit to 8,500?": "Approved, raise to 8,500". The owner had been told that the specification was at 8,189 of 8,200 words and that the edits bring it to 8,439. The draft carries all three lines in one pass because VH-257.1's Other video needs the student edition, VH-129.6, to be in the specification first. A rule "where this specification says Student submission, read Coursework submission" saves rewriting §9.1's later uses. The facts come from the shipped source and the record: the switch labels from `src/i18n/en-GB.ts`, twenty student masters from VH-129.6, the remake from VH-255's decision. The budget follows VH-206's precedent of 2026-10-27, a raise for approved rows on the owner's word.

**Supersedes:** 2026-10-27 — VH-206 — The spec's budget raised from 8,100 to 8,200 words for three approved rows, on the owner's word

**Deferred:** none

## 2026-12-12 — REFRESH-515 — The project takes pm-skills 5.1.5 by the refresh route: five files replaced, the record kept

**Decision:** The project runs pm-skills 5.1.5, build 036fc63, from 5.1.4 (07dc1f5) by the release's refresh route: the landing tool, the close verb, the stamp and the accessibility pack's `a11y-run.mjs` and `a11y-sample.mjs` replaced; the project's own files and settings kept; nothing under project/ and no hook, setting or signed file touched. Because the owner asked for it on 2026-12-12.

**Rationale:** The owner's words, typed in canon's planning chat on 2026-12-12, in one sentence that ends: "afterwards then please start another chat using opus (high) with codex astra (max) verification to refresh all projects to 5.1.5". The route: 5.1.5's Upgrade action 1 and the shipped README's "Refresh to a later 5.x", from build 07dc1f5, the source a clone of canon at the tag v5.1.5 outside the repository, rehearsed first in a scratch worktree and discarded. The tool's own line: "written: 5 replaced (tools/VERSION, tools/a11y-run.mjs, tools/a11y-sample.mjs, tools/land.mjs, verbs/close.md)". It kept two files, each by its line of 2026-12-02 ("kept by decision: tests/a11y/tsconfig.json (its own line); tools/jsdoc-ratchet.mjs (its own line)"), merged none and refused none, found 187 files under project/ byte-equal, and did not write `tests/a11y/project.mjs`. What 5.1.5 changes here (ONE-GATE, A11Y-LINT-ONCE): a close's step 5 runs the gate once, by `node tools/land.mjs check <ID> --staged`, which records a green run under the staged tree, the base and the gate's command, and the landing's `check` then stands on that run and does not run the gate again; the accessibility pack's lint step reads every file's ESLint configuration in one process; and the pack's starter `tests/a11y/project.mjs` takes its port from `A11Y_PORT`, which the refresh never writes, so this installation's file keeps its fixed port, nothing requiring a change. This gate decides on files: the Git history it reads (the memory check's scan of commit messages for lite closes, the stock checker's commit counts and its scan for a reused wish ID, an informational commit counter) only warns or informs and never fails, and the build id names HEAD's short SHA without a check on it; so a landing here may stand on the close's recorded run, and the root's `check <ID> --fresh` (the parent's REFRESH-515 entry, canon's wish ONE-GATE.7) is for the root's gate, which checks commit IDs from Git's history. `npm run check` here does not run the accessibility pack (`npm run a11y` is outside it), so the two pack tools are replaced but not run by this gate. The `- Landing checks:` line, the settings and the Second model line stay the owner's, as wish REFRESH-513.1 says. The contract and the record's templates do not change. No hook, setting or signed file changes. Rollback: one pull request that restores all three installations together, one ID-prefixed commit per ledger with its record saying so, since the rules file keeps the three on one version and the root's commit-ID check allows no commit across ledgers; nothing outside the repository changes.

**Supersedes:** 2026-12-08 — REFRESH-513 — The project takes pm-skills 5.1.4 by the refresh route: nine files replaced, three added, one removed, the record kept

**Deferred:** none

## 2026-12-12 — VH-14 — Shipped: 0.4.3 on both Xerte pages, uploaded through the owner's signed-in browser, each checked live to Save

**Decision:** 0.4.3 is on both Xerte pages, uploaded on the owner's word of 2026-12-12 ("do what we need to do to get this item live"; "signed in, go ahead") by Claude in the owner's signed-in Chrome, through each project's media browser: per page the eight files that differ from 0.4.1, `index.html` last, each read back byte for byte; 0.4.1's four unused bundles stay, wish VH-14.1. VH-14 closes at the release, as PLAN-6 set. Because the pages served 0.4.1, so neither VH-255's rescue nor VH-257's hotfix was live.

**Rationale:** A diff of the unpacked 0.4.1 and 0.4.3 packages left 28 of 36 staff and 24 of 32 student files identical; `index.html` last means the live page never names a file not yet there. The media browser follows its own address, read from the editor's call, and each folder was checked by its files before any upload. Checked in Chrome at each page's address, the first criterion: the version line `v0.4.3+20261212.45fc1ab1`; every listed asset loaded from the page with no 404, 24 staff closings and 20 student; a job of a 7 MB sample ran to "Save the video", not pressed, which would write to the owner's disk. On the student page, Other video with a typed title and subheading made a video opening on that plain card, no labels or date.

**Supersedes:** none

**Deferred:** none

## 2026-12-12 — VH-258 — The cut: 0.4.3, VH-257's plain title card for Other video, a zip per edition

**Decision:** The release is 0.4.3, a patch, tagged `finisher-v0.4.3` on `main`, a Xerte zip per edition built from a clean worktree of the tag, on the owner's word of 2026-12-12 ("Yes, cut 0.4.3"); it replaces 0.4.2 for the upload, and VH-14 now waits on 0.4.3's two zips.

**Rationale:** 0.4.2 holds VH-255's peak rescue; 0.4.3 adds VH-257's hotfix, with UVT-20's Chinese and Malay drafts, both already on `main` and the preview. A patch by DEV-INFRASTRUCTURE.md's bump rule. The packager refuses a dirty tree, and this checkout holds a foreign uncommitted line, reported and never committed, so the zips come from a worktree of the tag.

**Supersedes:** 2026-12-09 — VH-256 — The cut: 0.4.2, VH-255's peak rescue for the Xerte upload, a zip per edition

**Deferred:** VH-14

## 2026-12-11 — VH-257 — Shipped: Other video may open with a plain title card, a title and a subheading, drawn by the staff card's layout

**Decision:** In the student edition, Other video's "Add a title card" box is the student's, unticked at first; ticked, it shows Title and Subheading, empty, drawn with no labels, date or running time — the owner's word of 2026-12-11, "just a title and subtitle without any preset text".

**Rationale:** A hotfix for the released 0.4.2: a student whose video is not coursework could not open it with a card at all. This supersedes VH-129's plan for Other video's title card only. The student edition has no staff side, so the staff card's Title and Department fields are free in it; under Other video Department is labelled Subheading and Authors and Date are hidden and sent empty, so the worker's `staff` layout, its fit, refusals and tests carry the card unchanged and the protocol gains no layout. "Subheading", not "Subtitle": VH-86 keeps "subtitle" off the screen, because in video it means captions (spec §8); the gate's screen-text test refused it and the owner chose Subheading on 2026-12-11. The rule, the empty refusal and the result's summary have their own English words, with translators' notes; Their Chinese and Malay come as machine drafts from the parent, UVT-20, which lands with it, so neither page shows them in English unmarked, the WCAG 3.1.2 failure Codex's review (revise) found. The specification's §4.1 and §9.1 are corrected by the owner (VH-257.1). Checked in Chrome on the student dev page: the box, both fields, the empty refusal with focus on Title, the switch and back keeping the typing, and a video made whose first frames draw the card and whose summary names "a 5-second title card". VH-251 ports it with the rest of Other video.

**Supersedes:** 2026-12-01 — VH-129 — The plan: two build-time editions on today's interface, each with its own name, form, help link and statement; the student's without the official endings

**Deferred:** VH-251

## 2026-12-09 — VH-256 — The cut: 0.4.2, VH-255's peak rescue for the Xerte upload, a zip per edition

**Decision:** The release is 0.4.2, a patch, tagged `finisher-v0.4.2`, a Xerte zip per edition built from the tag, cut from `lane/VH-255` on the owner's word of 2026-12-09 ("where is the updated video finisher zip so I can upload to xerte (produce if not yet made)"); VH-14 now waits on 0.4.2's two zips, and shared-code work is paused on the owner's word ("other chats are focusing on this").

**Rationale:** The fix the owner wants uploaded is VH-255 (`28fd4146`), not yet on `main`; 0.4.1 holds neither it nor VH-247. A patch by DEV-INFRASTRUCTURE.md's bump rule. The Finisher on `origin/main` (`a1b3b747`) differs from `4f6c096c` only in VH-247's item file and the shared register's Name Graphics rows, which the Finisher does not read, so the tag holds what `main` holds plus VH-255. The merge of `lane/VH-255` into `main`, which publishes the preview, is the owner's to call while other chats work there.

**Supersedes:** 2026-12-04 — VH-254 — The cut: 0.4.1, the student edition at its new Xerte home, play_57300

**Deferred:** VH-14

## 2026-12-09 — VH-255 — Shipped: the peak rescue remakes the sound with a 0.3 dB margin, up to three times, the picture copied

**Decision:** VH-255 closes with the plan's rescue changed in two ways the measurements asked for: the margin is 0.3 dB, not 0.1, and a remake still over the ceiling is made again, its trim the last plus what it still measured over, up to three remakes and never past 1.5 dB in all; a rescued file more than 1 LU from target carries the existing "not quite at the usual level" warning.

**Rationale:** In real Chrome on macOS (`/spike-real.html?file=kit.mp4&trim=0.6`, the reported master's sound copied bit for bit), a 0.6 dB trim lowered the loudness by 0.600 and 0.602 LU, best and smaller, but the true peak by 0.58 and only 0.30 dB, the encode's overshoot moving between runs as `CODEC_PROBE` records; the picture came out byte-identical, 7,804 packets, and the rescued files passed the output check. The worker's loop has not run end to end: this Mac's encoder never goes over, and the Windows refusal is not reproduced here; the decision it makes, `peakRescueTrimDb`, is tested in Node. Criteria: (1) and (3) by the worker's loop and the remake, which removes the file it replaces; (2) by `verifyOutputAudio`'s allowance, the ceiling unchanged; (4) by `PEAK_RESCUE` and `REMAKE_ALIVE_EVERY_PACKETS` in `src/config/` and the Chrome runs; (5) wish VH-255.2, `docs/` untouched. Codex `gpt-6.2-astra`'s review of the candidate (CHANGES, seven findings), answered: (1) the remake's sound pass and its check now say they are alive as the picture copy does (`REMAKE_ALIVE_EVERY_SAMPLES`); (2) the output check measures loudness over the joined timeline, which the first check already did before this item and the rescue keeps so its arithmetic matches: wish VH-255.4; (3) a cancel between decoded samples now closes the sample; (4) each remake's and recheck's Mediabunny input is disposed; (5) the spike compares each packet's SHA-256 and timing and judges the rescued file, the worker's own loop left to wish VH-255.3; (6) floating-point slack on the inclusive limits (`roundingSlackDb`), tested; (7) the log's `onTarget` reads the contract's tolerance, and the spike no longer judges by a literal. Its recheck (CHANGES, three findings), answered: the remake says it is alive per block emitted, a gap's filled silence and the flush included; the forced spike fails unless each remake's loudness falls by its trim within `spikeDropToleranceLu`, or when there is no sound to remake; wish VH-255.2 and this item's trajectory line state the shipped margin, the retry and the 1.5 dB cap on the whole trim. Its second recheck (CHANGES, two findings), answered: the rescue says it is alive by the clock, every `REMAKE_ALIVE_INTERVAL_MS`, from every packet copied, block made and sample checked, the two count thresholds retired; the forced spike also needs a drop above zero. Its third recheck (CHANGES, two findings), answered: one clock from the worker's `checking` post, passed to the first output check, every remake and every recheck; every emitted block calls back, the title card's silence and branding included. Digest rule applied: house conventions, "Config is the only home for numbers".

**Supersedes:** 2026-12-09 — VH-255 — The plan: a finished file over the peak ceiling by up to the owner's allowance has its sound remade quieter from the source, the picture copied

**Deferred:** none

## 2026-12-09 — VH-255 — The plan: a finished file over the peak ceiling by up to the owner's allowance has its sound remade quieter from the source, the picture copied

**Decision:** When the finished file fails the output check on true peak alone, the worker asks the pipeline to remake only its sound — the same chain, gain and limiter, its output turned down by the excess plus 0.1 dB — and to mux it with the finished picture's packets copied, then checks the new file again; allowed while the trim is at most 1.5 dB and the rescued loudness within 1.5 LU of target, the owner's "inconsistencies of 1 to 1.5 dB are acceptable" (2026-12-09); anything else is refused as today.

**Rationale:** The owner's report of a Resolve master refused on Windows Chrome, and the measurements in the item's Notes: the probe's 240-of-308-second sample under-reads the encode's overshoot. The owner chose the volume trim over a second full encode and over a wider probe margin. The trim sits after the limiter, since gain before it moves no peak already at the limiter's ceiling; the sound is remade from the source rather than the finished AAC re-encoded, which would be a second generation that overshoots again. The second step proposed in chat — a lower limiter ceiling with the gain solved again for a larger excess — is not built: the 1.5 dB allowance covers four times the largest miss measured; wish VH-255.1. The specification's §5.2 step 6 and §13 criterion 2 change by the owner's approval: wish VH-255.2.

**Supersedes:** none

**Deferred:** none

## 2026-12-09 — VH-247 — PLAN-10's extended run stopped on the owner's word and recorded blocked, not a result; the milestone stays open

**Decision:** The phase close's `npm run a11y:extended` of 2026-12-09, run as declared, was stopped at test 621 of 844 on the owner's "Yes, stop it" and is recorded blocked, not as an outcome: the pack's browsers cannot take the Finisher past its start-up check, the block VH-249 recorded; PLAN-10's milestone stays open, the owner's to close by an exception or after VH-251.

**Rationale:** **The owner's words.** Asked in this item's chat how to run it, since `tests/a11y/project.mjs` declares no VoiceOver journey ("VoiceOver journeys are written at their first attended run"), the owner chose "Run as declared (Recommended)": the other engines, touch, media and the review's material, VoiceOver's rows not run and its canary skipped (`--no-canary`). Then, in the parent's chat, answering "Should I ask VH-247's session to stop the run now and record it as blocked, rather than let it run another 1½ hours?": "Yes, stop it". **The first run** errored before any browser: this worktree had no build, so `npm run preview` served nothing and Playwright's web server timed out at 60 s; the report read "error; 0 checked, 1 failed, 69 unverified, 16 blocked of 86 applicable; exit 2". **The second run**, on a `BASE_PATH`-unset build of `4f6c096c` (tree `0322e851`), ran from 14:33 and was stopped at about 17:15, at test 621 of 844: Chromium 246 run, 182 failed, 64 passed; Firefox 246, 178, 68; WebKit 129 of 246, 89, 40; touch not reached; no method tool, report or bundle ran, so no summary, no `coverage-next.json` and nothing written in the checkout; the coverage file's extended run stays unset (docs/extended.md: a run that left no valid proposal "advances no date"). **Why blocked**, from the page's own log in each failure's snapshot: Chromium's headless shell refuses H.264 encode (`avc1.64002a`), VH-249's block; Firefox 142 encodes H.264 but refuses AAC encode (`mp4a.40.2`), so its start-up fails too; WebKit 26.0 passes the System check ("all passed"), and why its 89 failed is not recorded, as Playwright writes its errors at the end of a run. Chrome with WebCodecs is the one supported browser (the profile's Runtime line); the browser that opens file states is VH-249.5's, decided in VH-251, and WebKit passing start-up is evidence for it. **The run folders**, `a11y-extended-TZJs28` (the first) and `a11y-extended-V3MMTP` (the second) in the system's temporary folder, are copied with both logs outside the repository, to the parent's notes folder as `VH-247-extended-2026-12-09/`; none is kept at a bundle path, as no proposal was made. **The milestone**: PLAN-10's Items, VH-129 and VH-247, both shipped; its backlog heading stays open, with no recall run, until the owner grants an exception or VH-252's attended run follows VH-251; VH-247's Now asks.

**Supersedes:** none

**Deferred:** VH-252

## 2026-12-09 — VH-247 — Shipped: the Finisher's Chinese and Malay read from the translation register every tool shares, the note by rule; its own tables and scripts retired

**Decision:** VH-247 closes against its six criteria: the Finisher's zh-Hans and ms-MY come from the register's generated tables through a thin loader, the machine-translation note follows each table's `reviewed`, its own tables, sheet scripts and table writer are retired, and the register takes its rows, editions and drawn words from the Finisher; PLAN-10's milestone, its two items shipped, stays open for its phase close, which needs the attended extended run or the owner's exception.

**Rationale:** The steps: the plan `3995d2f9`, step 2 `9ee56b5f` (the loader, the switch, each row's `drawn`), the parent's UVT-16 `a46e3582` (the root's adapter on each row's `drawn`, the seed on the frozen filled sheet alone), step 3 `e68e8cc3` (the retirements); each reviewed by Codex `gpt-6.2-astra` to APPROVE before it landed. The criteria: (1) all 533 English messages are register rows keyed `finisher:<key>` with where each shows, its note and its products, the student edition's 525 tagged so; the root gate's `translations.mjs check` fails a table out of step and reports the register's lag behind the Finisher's English, as the owner's answer (b) reads "a test fails" (the parent's decision of 2026-12-03), "in step" at every step here. (2) The eight drawn rows, `titleCard.card`'s seven and `closing.internalWords`, are marked by the Finisher's own `sheetRows()`, pinned by a test; the root's list is retired (UVT-16). (3) The tables are written only by the root's `scripts/translations.mjs`; `src/i18n/zh-Hans.ts`, `ms-MY.ts`, `scripts/strings-sheet.mjs`, `strings-table.mjs` and `strings-table-source.mjs` are deleted and `sheet.ts` reduced to the rows the register takes; no table is in the Finisher to edit. (4) `MACHINE_TRANSLATED` is `machineTranslatedIn` over the shown edition's tables, tested on reviewed and unreviewed fixtures; no hand edit lifts it; a table is `reviewed` when every row of it is, and the edition tags follow bundle membership (UVT-4), so a student-only sentence such as `statement.about.updated` sits in the staff table too and holds the staff note (the close check, finding 2): wish VH-247.4. (5) Every draft keeps the English it was made from in the register (UVT-4's seed, rebuilt byte for byte from the frozen sheet in UVT-16's handoff), so the first request asks for review. (6) `npm run check` green in `finisher/` and at the root at each step (each commit's `Verify:`). The page is unchanged: both editions' tables deep-equal to those shipped at `ed6b998c`; the student bundle grows 41 kB, 2.4 kB gzipped. Rule 7: step 3 removed ten test cases of retired code; each one's successor coverage is listed in the item's Notes of this day, their retirement being the owner's criterion 3. Wishes: VH-247.1 (a reviewed `closing.internalWords` needs the tails rebuilt), VH-247.3 (the checker's 49 warnings for retired paths in item files), VH-247.4 (edition tags); VH-247.2 retired, paid by UVT-16; VH-105.2 narrowed to the register's route. **PLAN-10's milestone** (Items VH-129 and VH-247, both shipped) is not closed: the close verb's Phase close wants `npm run a11y:extended`'s dated outcome first, and that run is attended (VoiceOver, a headed browser, the keyboard free), the owner's, with the Finisher's pack start-up blocked until VH-251 (2026-11-27 — VH-249); the item's Now asks the owner. Digest rule applied: house conventions, "Prefer pure functions over classes" (the loader's `fromRegister` and `machineTranslatedIn` are pure and tested on fixtures).

**Supersedes:** none

**Deferred:** VH-252

## 2026-12-09 — VH-247 — The plan: the Finisher reads the register's tables through a thin loader, in three steps around one parent item

**Decision:** VH-247 switches the Finisher to the register's generated tables through a thin loader, the "machine translated" note following each table's `reviewed`, in steps that keep both gates and the root's commands working: (2) the loader and the switch, the Finisher's rows carrying `drawn`; then a parent item moves the root's Finisher adapter and seed off what the Finisher retires; (3) the sheet reduced to the rows the register takes, the local generators and table modules retired; (4) the close — on the owner's answer (b) of 2026-12-03 and the item's criteria.

**Rationale:** **Blind drafts** (the model policy's scoping row): Claude Opus 5.5 at high and Codex `gpt-6.2-astra` at high, from the same sources at `ed6b998c`. Agreed: a loader in `src/i18n/` walks English's own shape (arrays and plural objects kept, `meta` per language set in the Finisher, never translated) and takes each message from the edition's table where it has text whose placeholder names, sorted and distinct by `compile.ts`'s grammar, are English's, and English's own leaf otherwise, so a student table's missing staff words fall back to English's folded value; `MACHINE_TRANSLATED` leaves `src/config/languages.ts` and becomes a rule over the shown table's `reviewed`, so a review lifts the note per edition with no hand edit; content tests over the translated words stay, now guarding the register's rows in every gate. A scratch proof at `ed6b998c` rebuilt both editions' zh-Hans and ms-MY tables deep-equal from the four generated tables. Differences, settled: (1) order: Claude deleted the Finisher's tables and sheet routines first, leaving the root's `seed` to refuse; Codex put the root's adapter switch between the Finisher's steps, so no root command breaks; Codex's is taken. Step 2 therefore leaves `src/i18n/zh-Hans.ts`, `ms-MY.ts`, the generators and `sheet.ts`'s seed exports as they are, no longer read by the app but still the root's `seed` input, so a reviewed correction cannot make `seed` refuse (the step's review, finding 1); it adds `drawn` to `sheetRows()`'s rows, and moves every check of what the app ships, `check-build` and the language tests among them, to the loaded tables in the same commit (the recheck, finding 3), the generator's byte test alone staying on the historical modules; step 3 waits on the parent item, whose handoff runs the real adapter against a disposable register, a second seed changing nothing, and then deletes them. (2) edition selection: Codex a Finisher Vite adapter emitting the edition's data; Claude the edition's JSON chosen by `STAFF_WORDS`, as the English table's guards are folded today; settled as both: the JSON chosen by `STAFF_WORDS`, Vite's `json` set `{ stringify: false, namedExports: false }` so each message ships as a string literal `check-build` can find (the review found the staff title only inside a `JSON.parse` payload), and a pre-transform in `vite.config.ts` deleting every `STAFF_ONLY_KEYS` message from a student table before bundling, so a key made staff-only before the register is refreshed never reaches a student bundle; both proved on emitted JavaScript. (3) Codex found the switcher test demanding a non-empty `MACHINE_TRANSLATED`, which a finished review would turn red: replaced by fixtures for reviewed and unreviewed tables. (4) Codex found that a reviewed change to `closing.internalWords` changes shipped closing tails, which `test/closing-assets.test.ts` holds to the table: wish VH-247.1. The parent item is wish VH-247.2 until the parent opens it. **The parent item asked for** (its ID the parent's): read each row's `drawn` from the Finisher's rows, retiring `FINISHER_DRAWN`; decouple `seed` from the Finisher's `sheet.ts` and table modules, the filled sheet kept as frozen evidence read with `shared/i18n/csv.ts`; `shared/README.md`'s rows. Acceptance read as (b) has it: criterion 1's failing test is the root check's lag line and its table check; criterion 5 is the seed's record, kept.

**Supersedes:** none

**Deferred:** none

## 2026-12-08 — REFRESH-513 — The project takes pm-skills 5.1.4 by the refresh route: nine files replaced, three added, one removed, the record kept

**Decision:** The project runs pm-skills 5.1.4, build 07dc1f5, from 5.0.4 (71967d6) by the release's refresh route, by way of 5.1.3's (f8b926e) on the same branch: nine tools and verbs replaced, three added, verbs/control.md removed; the project's own files kept by REFRESH-504's lines; nothing under project/ and no pack file, hook, setting or signed file touched by the refresh. Because the owner asked for it on 2026-12-08 and 2026-12-09.

**Rationale:** The owner's words, typed in canon's chat on 2026-12-08: "when done, upgrade all projects". For 5.1.4, asked whether to cut it once FEWER-STOPS had landed and then add its refresh to the open pull requests, on 2026-12-08: "Yes, one cut"; and on 2026-12-09: "I'm going to bed, so please proceed with this until it lands, then upgrade all projects using pm-skills". The route: 5.1.3's Upgrade action 1 and the shipped README's "Refresh to a later 5.x", the source a clone of canon at the tag v5.1.3 outside the repository, rehearsed first in the same clone and discarded by the commands the tool prints. The tool's own line: "written: 9 replaced (tools/VERSION, tools/brief.mjs, tools/check.mjs, tools/harness.mjs, tools/ledger.mjs, tools/migrate.mjs, verbs/close.md, verbs/intake.md, verbs/plan.md); 3 added (tools/drive.mjs, tools/land.mjs, verbs/drive.md); 1 removed (verbs/control.md)". It kept two files, each by its line of 2026-12-02 ("kept by decision: tests/a11y/tsconfig.json (its own line); tools/jsdoc-ratchet.mjs (its own line)"), merged none and refused none, and found 185 files under project/ byte-equal. What the four releases change here: a close ends by `node tools/land.mjs check <ID>`, then `node tools/land.mjs land <ID>` (the close verb's step 7), and until the profile carries a `- Landing checks:` line that tool pushes nothing and stops for the owner; the control verb is retired and one chat that drives takes its place (`verbs/drive.md`, `tools/drive.mjs`), opening no phase from Next until a decision records the owner's review of the lines there; `tools/harness.mjs` proposes other Claude settings than it did, a package's add asking first and no rule naming `gh pr merge`, and the refresh writes none, so the hooks and settings kept by hand stand as they are. The Landing checks line and the Next review are the owner's, and wish REFRESH-513.1 holds them. Then 5.1.4's refresh (its Upgrade action 1, from a clone of canon at 07dc1f5, the release's merge, on this branch) took the installation on from 5.1.3; the tool's own line: "written: 6 replaced (tools/VERSION, tools/drive.mjs, tools/harness.mjs, tools/land.mjs, tools/ledger.mjs, tools/migrate.mjs)". 5.1.4 carries LAND-PRIVATE, by which a close's landing on a private repository of GitHub's free plan now goes on where 5.1.0 to 5.1.3 stopped (this repository is public), and FEWER-STOPS, the owner's `node tools/harness.mjs --widen`, read first with `--print` and run in a terminal of his own, which brings the Claude settings up to the profile and this build. Here `--widen --print` prints settings whose hooks run `${CLAUDE_PROJECT_DIR}/finisher/tools/session.mjs`, the tool's folder written into their path, which the profile's Harness line, hooks kept by hand, rules out. The refresh writes no settings; whether to run `--widen` is the owner's, and wish REFRESH-513.1 holds it. The contract and the record's templates do not change. No signed file changes. Rollback: `git revert --no-edit` of the two refresh commits, the later first, or revert the pull request's merge commit; nothing outside the repository changes.

**Supersedes:** 2026-12-02 — REFRESH-504 — The project takes pm-skills 5.0.4 by the refresh route: 3 files replaced, the record kept

**Deferred:** none

## 2026-12-04 — VH-254 — The cut: 0.4.1, the student edition at its new Xerte home, play_57300

**Decision:** VH-254 closes: the student edition's address is play_57300, in the staff page's link to it and in the student statement, whose last-updated date moves to 2026-12-04; the two feedback forms stay; the lint leaves `release/` alone; the release is 0.4.1, a patch, tagged `finisher-v0.4.1`, a Xerte zip per edition built from the tag after this commit — on the owner's word of 2026-12-04.

**Rationale:** The owner remade the Xerte projects after a problem and wrote "I will need to update all instances and reupload" (VH-254's Notes hold the words and the six new addresses verbatim); 0.4.0 named the student edition's old page, play_57263, in the staff page's link and in the student statement, so both packages change. Asked which form 0.4.1 should open, the owner answered "Keep the two forms (Recommended)". A patch by DEV-INFRASTRUCTURE.md's bump rule, the address a fix. The lint's new ignore follows the day's first gate run, which failed only on the owner's unzipped 0.4.0 folders in `release/`. The link back to a lobby from each edition (wish VH-226.8) waits for the parent's lobbies (UVT-11), not this cut. It supersedes VH-253's entry in its upload target only: 0.4.0 stays cut and tagged, and VH-14 now waits on 0.4.1's two zips.

**Supersedes:** 2026-12-03 — VH-253 — The cut: 0.4.0, the two editions released on the owner's word, a Xerte zip for each, tagged per tool

**Deferred:** VH-14

## 2026-12-03 — VH-253 — The cut: 0.4.0, the two editions released on the owner's word, a Xerte zip for each, tagged per tool

**Decision:** VH-253 closes: the release is 0.4.0, a minor carrying VH-129's two editions, VH-161's offline after first load and VH-246's first fix, tagged `finisher-v0.4.0`, one Xerte zip per edition to be built from the tag after this commit; the statements are as VH-129 left them, VH-137's review not had — on the owner's word of 2026-12-03, "Yes, cut 0.4.0".

**Rationale:** The owner's word in chat on 2026-12-03, whole, in answer to "Shall I cut 0.4.0 from today's code and build both Xerte zips?": "Yes, cut 0.4.0". The owner was told first that 0.3.1, the release VH-14 named, is the package cut before the split, that both feedback forms are still empty (wish VH-129.4), and what Xerte serves: `play_56624` 0.2.0 (VH-14's Notes, 2026-12-03), `play_57263` nothing yet. A minor by DEV-INFRASTRUCTURE.md's bump rule ("minor for a completed milestone"): the two editions are the milestone the owner raised on 2026-11-26 (PLAN-10). `package.json` moved by `npm version`; the root's lockfile names no Finisher version since the restructure, so it is unchanged, and no dependency changes. The tag is `finisher-v0.4.0`, not `v0.4.0`: the repository holds two tools, and the parent's wish UVT-6.14 asks for release tags per tool before the next cut, the old `v` tags kept; that line stays open in the parent's ledger for Name Graphics. The statements: both last updated on 2 December 2026 by VH-129's close, next review by 2 March 2027; VH-137, the owner's review, has not happened. It supersedes VH-245's entry in its upload target only: 0.3.1 stays cut and tagged, and VH-14 now waits on 0.4.0's two zips. The version identity is the Always rule's two parts (`project/rules.md`) as DEV-INFRASTRUCTURE.md's "Version management" gives them: the product version from `package.json`, the build id read back into each zip's name. What the cut has not had, said to the owner with it: a Mac Pro walk, a real phone, a screen reader, a person's look at the student edition beyond its WAVE check. Digest rule applied: house conventions, "Two layers" (the automated gate never replaces the manual one; what only a person can verify is named above).

**Supersedes:** 2026-11-25 — VH-245 — The cut: 0.3.1, Phase 9's fixes released on the owner's word, the statement unchanged

**Deferred:** VH-14, VH-137, VH-161

## 2026-12-02 — REFRESH-504 — The project takes pm-skills 5.0.4 by the refresh route: 3 files replaced, the record kept

**Decision:** The project runs pm-skills 5.0.4, build 71967d6 (the tag v5.0.4 of canon), from 5.0.3 (d599678), by the release's refresh route: tools/VERSION, verbs/control.md and verbs/orchestrate.md replaced as a set; none of the project's own, tools/jsdoc-ratchet.mjs and tests/a11y/tsconfig.json kept by decision; AGENTS.md, CLAUDE.md and every file under project/ untouched by the refresh. Because the owner asked for it on 2026-12-02.

**Rationale:** The owner's words, typed in canon's chat on 2026-12-02: "please upgrade route plotter, [redacted], uon video aps, and pm-skills itself, to the latest version of pm-skills (5.0.4) in 60 minutes". The route: 5.0.4's Upgrade action 1 and the shipped README's "Refresh to a later 5.x", the source a scratch clone of canon at the tag v5.0.4 outside the repository, rehearsed first against the release's pull request head on a throwaway clone. What 5.0.4 changes here: the controller verb no longer stops at a compaction or its Session line and keeps one state file, `<checkout>-lane/control.md`, read on every wake; the orchestrate verb's notes file has one place, `<checkout>-lane/notes.md`, with one keeper, the owner alone opens its successor, and it asks him for one word at eight wakes or eight starts. Neither verb has been run since the change, as the release says. The contract, every tool's code and the record's templates do not change. No signed file changes. Rollback: `git revert --no-edit` of the refresh commit, or revert the pull request's merge commit; nothing outside the repository changes.

**Supersedes:** 2026-11-26 — REFRESH-503 — The project runs pm-skills 5.0.3 (build d599678), taken by the refresh route before the parent ledger is founded

**Deferred:** none

## 2026-12-02 — REFRESH-504 — Files the refresh would refuse stay as they are, each by its own line

**Decision:** `tools/jsdoc-ratchet.mjs`, `tests/a11y/tsconfig.json` stay as they are across the pm-skills 5.0.4 refresh, each kept by its own Migration edit line below. Because a rehearsal of the refresh on a throwaway clone refused each one, and pm-skills 5.0.4's Upgrade action 1 names this line as the way through.

**Rationale:** The owner's word of 2026-12-02, typed in canon's chat: "please upgrade route plotter, [redacted], uon video aps, and pm-skills itself, to the latest version of pm-skills (5.0.4) in 60 minutes". The refresh route (`node <source>/tools/migrate.mjs --root . --refresh --source <source> --item REFRESH-504`), rehearsed against the release's head before the tag, refused 2 file(s) and wrote nothing. 5.0.4's Upgrade action 1: "If it refuses a file of your own on a path it replaces, such as a script beside the tools or a test beside a pack's, the refresh needs a decision committed before it that keeps the file, by a `- Migration edit: <path> — re-applied — <why>` line". The owner's ruling for the same refusal in the 5.0.3 round, 2026-11-26, was "Carry them in the record (Recommended)", applied here the same way. 5.0.4 changes none of these files in its source, so keeping them loses nothing. Not taken: one line carrying a folder whole, which would also keep a file left there by mistake.

- Migration edit: tools/jsdoc-ratchet.mjs — re-applied — pm-skills's JSDoc pack ratchet (V31-JSDOC-FLAG), installed by VH-249 from v5.0.3 byte for byte; equal to 5.0.4's copy; kept as it is
- Migration edit: tests/a11y/tsconfig.json — re-applied — the project's own: the TypeScript settings that type-check the accessibility harness, written by VH-249 beside the pack's tests; no pm-skills file; kept as it is

**Supersedes:** none

**Deferred:** none

## 2026-12-02 — VH-129 — Shipped: two editions from one source, the student's without the official endings and without the staff side's words; both on the preview, each with its own statement

**Decision:** VH-129 ships: the staff and student editions build from one source by Vite's mode, each with its own name, help link, feedback form and statement, the student's without the official endings and without any word that names the staff side; both pages' WAVE checks (2 December 2026, build a85b5bb: 0 errors, 10 out of 10) and both statements' dates are in — on the owner's checks of 2026-12-02 (VH-129's Notes).

**Rationale:** Steps 2 to 7 (19f35e34 to eb641f3c) and the parent's UVT-10 (dbc51aee), which builds both on the preview at `finisher/` and `finisher-student/` and links both from the placeholder lobby, met the criteria but the WAVE check and the dates. The fifth writer found the student scripts still named the staff side and folded every such value out at build time (a85b5bbf), held by `check:build` both ways, Codex-checked. The WAVE checks were run by the orchestrator in Chrome with WebAIM's WAVE on the owner's instruction ("you can check … using your own tooling or tiny fish, then close VH-129"), not by a person by hand: the plan's close condition, a check "by a person", is met by the owner's direction to have it run so and to close on it; this entry supersedes the plan in that close condition only, the rest of the plan standing. Results, both pages live on the preview at `v0.3.1+20261202.a85b5bb`: `/UoN-Video-Tools/finisher-student/` 0 errors, 0 contrast errors, 1 alert (HTML5 video or audio), AIM 10 out of 10; `/UoN-Video-Tools/finisher/` the same. The student statement's three pending sentences give way, on the orchestrator's choices on the owner's word to close, to the staff statement's compliance wording (`statement.compliance.text`), the WAVE sentence (`statement.testing.wave`) dated 2 December 2026, and a last sentence of its own, `statement.about.updated`, its dates naming no reviewer, since no person has reviewed it (Codex's codex-2: `statement.about.dates` says "Joe Bell reviewed it"); no checks by hand and no October walk, which stay the staff page's; the pending keys are removed (d594e827). Dates: the staff statement updated 2 December 2026, next review by 2 March 2027, its WAVE date 2 December 2026, its reviewer kept; the student statement written 1 December 2026, updated 2 December 2026, next review by 2 March 2027. Standards applied: wcag-2.2-aaa (the statement claims only checks its page has had); house-conventions (numbers and dates in `src/config/`). VH-251 ports, beside the plan's list (decisions, 2026-12-01 — VH-129 — the plan): the per-edition names and footer; the staff footer's link to the student edition; the per-edition statements' paragraphs and dates (covers, testing, about); `package:xerte --edition`; and the student bundle and page free of the staff side's words (`STAFF_WORDS`, `STAFF_ONLY_KEYS`, `check:build`'s staff-words check, no staff word in `index.html`'s comments), whatever renders the page. VH-247's wait on VH-129's words is paid: its line keeps only UVT-4; VH-250's wait on VH-129 is paid too, its line keeping VNG-6 (PLAN-15). Left as wish lines, each open: VH-129.2 (the official endings off the public repository), VH-129.3 (sign-in), VH-129.4 (the two forms' design), VH-129.5 (the accessibility pack's declarations per edition), VH-129.6 (the specification, for the owner), VH-129.7 (a Node command for test media).

**Supersedes:** 2026-12-01 — VH-129 — The plan: two build-time editions on today's interface, each with its own name, form, help link and statement; the student's without the official endings

**Deferred:** VH-251, VH-247

## 2026-12-01 — VH-129 — The plan: two build-time editions on today's interface, each with its own name, form, help link and statement; the student's without the official endings

**Decision:** VH-129 builds a staff and a student edition from one source by Vite's mode, the student's without the four official tails or the code that names one, refused by the page, the worker and the pipeline; its criteria are rewritten from the owner's answers, and each edition has its own feedback form, replacing the shared one — on his words of 2026-11-30 and 2026-12-01 (VH-129's Notes).

**Rationale:** The plan, reviewed by Codex (gpt-6.2-astra, high, twice: "revise", then its answers), is in the orchestrator's lane for VH-129, `plan.md`; its steps are commits 2 to 7 of this item: the edition at build time and the student bundles; the pipeline's refusal; the two pages; the names, help, feedback and packages; the statements; the documents. The owner settled: the editions' names and closings, the student switch "Coursework submission" or "Other video" with Internal use only locked on, the staff page with no switch, Smaller file first for students, each edition its own help link and statement, one copy of the student edition on the student site that the staff side links to ("Link to it"), the two Xerte addresses (`play_56624` staff, `play_57263` student), and the two forms (staff `uET11ijMNh`, student `hxykLg0f8X`), which change answer 9's "Shared" for the form only; the problem report stays shared, its subject and copied text naming the edition. The writer's choices, each the owner's to overturn and named in the handover: the student page opens on Coursework submission, the owner's order, when nothing is remembered; the staff page's footer links to the student edition; the translation email's subject names the edition; the student builds write `dist-student/` beside `dist/`, so the parent's workflow can copy both, staff kept at `finisher/` on the preview and the student at `finisher-student/`, sibling folders, so neither service worker controls the other; on Xerte each edition needs its own upload folder for the same reason. The student scripts leave out the official tail's code, which a `define` folds (Codex checked it in Vite 8.2.2); their source maps keep their sources, as VH-40's diagnostics policy has it, because the repository is public and the student edition steers, not locks (answer 11). Both editions share one origin on the preview and on Xerte, so the staff page never reads or writes the remembered side. The student page's own WAVE check is a person's and a close condition. VH-251 ports, beside the rest of today's interface: the switch per edition and Other video with its record and summary; Internal use only locked in the student edition; the title card under Other video; the student preset's start; the names per edition; the footer's help link, form and the staff link to the student edition; the statement per edition; the inventory's assertions for both editions. The preview's two folders and the placeholder lobby are the parent's (its wish PLAN-14.1); this item closes when they ship.

**Supersedes:** none

**Deferred:** VH-251

## 2026-11-30 — PLAN-15 — VH-129, the staff and student editions, comes before the rebuild: Phase 12 waits with VH-250 at step 2 of 19

**Decision:** VH-129 follows Name Graphics' pilot (VNG-15), on today's interface, starting on the owner's answers; Phase 12 waits with VH-250's steps 1 and 2 in, and resumes at step 3 after VH-129 and Name Graphics' VNG-6, its items unchanged; VH-251 then ports what the student edition changes in the interface and covers both editions — on the parent's PLAN-14 of 2026-11-30, the owner's order.

**Rationale:** The parent's PLAN-14 of 2026-11-30 holds the owner's words, the measurements and the costs taken, and orders the work across the ledgers. Here: PLAN-12 had VH-129 wait for this phase and the parent's UVT-9; it now waits for neither, only for the pilot before it in the owner's order. Its criteria ask a build-time edition beside the Xerte mode in `vite.config.ts`, the pipeline's refusal (`brandingChoiceFor`) and a test of the package, none of which the rebuild replaces; what it changes in today's interface, the video kind's controls and what the owner's answers add, VH-251 ports with the rest, its inventory holding the edition's assertions. To start it needs the owner's answers (wish VH-226.1 and its Now; where each edition is hosted is answered there); to close, its preview criterion needs a parent item for the deploy workflow and the placeholder lobby, the parent's wish PLAN-14.1. Every step of VH-250 is its own green commit, so the wait leaves the gate green at `0d0e3d3d`, the forms kind merged and `erasableSyntaxOnly` taken. VH-252's two close criteria, which named VH-129 as the next item waiting on UVT-9, are reworded in its file. The 26 accepted points (PLAN-9) still wait for Phase 12. No Items line: Phase 12's membership stands as PLAN-12 gave it.

**Supersedes:** 2026-11-26 — PLAN-12 — Phase 12, the full pm-skills stack: the Finisher rebuilt on the app opinion's forms kind, React and Carbon React, before VH-129

**Deferred:** VH-250, VH-251, VH-252

## 2026-11-28 — VH-250 — The forms kind copied by canon v5.0.3's installer and merged into the Finisher's own: the React entry `src/root.tsx`, the sample data code removed, the packages it uses declared

**Decision:** canon v5.0.3's `app/install.mjs` copies the forms kind, merged into the Finisher's configurations, none kept beside them; its tool-local base, core project, sample model, validation and persistence removed; `src/root.tsx` renders a stateless Carbon shell while `index.html` keeps `src/main.ts`; the packages the folder uses declared as devDependencies at the root's specifiers — on "everything approved" (PLAN-11).

**Rationale:** VH-250's criterion: "The app pack's forms kind copied by canon v5.0.3's app/install.mjs; its `tsconfig.json`, `index.html`, Vite and Vitest configurations merged into the Finisher's own, never beside them". With our `tsconfig.json` and `index.html` set aside, the installer (canon `d599678`, `--kind forms`) copied 19 files; both were restored byte for byte, and `project/digests/app-opinion.md` was already the pack's (VH-249). Merged, not kept: the pack's `tsconfig.json`, its JSX and libraries the root's layers, so the folder project extends `../tsconfig.test.json` (the base with `ES2025.Intl` and `react-jsx`), its include unchanged, until the five projects arrive (steps 3, 9 and 18); `vite.config.mjs` and `vitest.config.mjs`, which Vite and Vitest would read before `vite.config.ts`: the IBM Plex alias, pointed at the root's install and named in `server.fs.allow`; the pack's `allowOnly: false`, so a focused case fails the run rather than skipping its siblings (Codex's review); its Vitest include and its forks and worker count are not taken, since the gate runs `test/`, the EBU harness, every source test and the shared tests under the tool's build identity, the DSP tests' timeout and scheduling unchanged; `eslint.config.mjs` and its `eslint.base.mjs`: the root's `jsxA11y()` and `reactHooks()` layers, `.dependency-cruiser.cjs` linted as CommonJS outside the type-checked set, as Name Graphics' (VNG-14); the escape layer waits for steps 11 to 17, which mend its 532. Not kept: `tsconfig.base.json` (the Finisher extends the root's, UVT-7); `tsconfig.core.json` (step 3 writes the Finisher's); `src/core/model.ts`, `model.test.ts`, `model.property.test.ts`, `validation.ts`, `validation.test.ts` and `src/adapters/persistence.ts`, the starter's sample that keeps typed names in local storage, which nothing in the Finisher asks for. `src/main.tsx` becomes `src/root.tsx`, never `main` beside `src/main.ts`; `src/ui/App.tsx` is a heading and an empty-state line in Carbon's `Section` and `Heading`, no state, no storage; `src/ui/theme.scss` as Name Graphics' took it, unserved until VH-251. `.dependency-cruiser.cjs` (with `types` among its condition names) and `knip.json` are copied, their scripts `boundaries` and `deadcode` outside `check` until steps 8 and 10 write their rules and entries from the real imports. `npm run typecheck` adds UVT-7's entry check over the folder and harness projects with `--entry src/root.tsx`: every TypeScript file read by one, the entry read by the compiler and ESLint's project service. Declared as devDependencies at the root's specifiers, beside the accessibility pack's seven: mediabunny, react, react-dom and @carbon/react (the four direct runtime dependencies), @ibm/plex, sass, typescript, vite, vitest, prettier, markdownlint-cli2, knip, dependency-cruiser, typescript-eslint, @types/react, @types/react-dom and @types/prop-types; not as `dependencies`, since the install is the root's (VH-226) and `test/kept-identifiers.test.ts` holds that field absent; nothing is added to the root's install or lockfile (rule 7: this entry is the dependency decision). Proved: the gate green, 2,001 passed and 1 skipped, the same cases as before (lane comparator); a scratch build of `src/root.tsx` with the Finisher's own config compiled Carbon's Sass and bundled Plex's ten font files from the root's install, none fetched; the site and the Xerte package build as before.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The accessibility baseline records a blocked start-up: the pack's browser cannot encode H.264

**Decision:** today's interface, declared in `tests/a11y/project.mjs` and `project/a11y/coverage.json`, is measured by the standard command as installed; the pack's Chromium headless shell refuses H.264 encode, so the baseline records the blocked start-up and every file state and journey failing "start-up blocked"; the command enters the gate in VH-251 with its first ported journey and reads the live entry from the switch on — on the orchestrator's ruling of 2026-11-27.

**Rationale:** Probes on a `BASE_PATH`-unset build (lane evidence): Playwright 1.56.1's Chromium 141.0.7390.37 headless shell refuses H.264 encode and decode and AAC decode, so the System check fails "Output video format (H.264)" and the picker stays disabled; its full Chromium encodes H.264, refuses H.264 and AAC decode, opens a VP9/Opus WebM. The pack's runner names the headless shell explicitly (`tools/a11y-run.mjs:122-132`, `chromium-headless-shell` in Playwright's `browsers.json`) and its config selects headless Chromium with no channel (`tests/a11y/playwright.config.ts:23`, `:36`), so the run is as installed. `npm run a11y` on 2026-11-27, tree `aecee37c` (`41e3b062` with the two declarations, as corrected on Codex's review): 2 checked, 54 failed, 30 unverified of 86 applicable, as the first run on tree `96e49c23`; ten states open while blocked, each with a reviewed snapshot and one after each of its interactions, so 4.1.2's snapshot method passes in all ten (the row fails on the file states and axe); six file states, five keyboard functions and six journeys fail "start-up blocked", so the corrected trim, make and progress journeys await VH-251's browser. Other failures, named in the report: contrast and forced colours time out at the pack's state-cue click, 2.1.1's radio count, 2.3.3 on 0.01 ms transitions, hidden radio inputs, the statement's two links named "" in the pack's check while it is closed (named, and passing, once it opens), a 20 px help button. The five lint rows read not run. Coverage calls from the interface: media and interruptions present; flashing, hover-focus-content, page-set absent. The report, `run.json` and `methods/lint.json` are in `project/a11y/baseline-2026-11-27/`, ignored by markdownlint as the renderer wrote it (MD034 on the feedback address); `doctor.json` names a home path and stays in the lane. `npm run a11y:doctor -- --no-canary`: engines, touch, media, flash-capture and ai-review ready; blocked: vo (no canary), pdf (no veraPDF), ios-audit (no Xcode), android-checks (no SDK), native-journey (no device). The checker's extended-run warning is VH-252's attended run. VH-251 puts the command in the gate with its first ported journey, against the new interface (its criterion "from the commit that ports a journey"), and reads the live entry from the switch on; VH-249.5 asks it for a browser that opens file states; VH-249.6 is the pack's finding.

**Supersedes:** none

**Deferred:** VH-251, VH-252

## 2026-11-27 — VH-249 — The Carbon lines cite the root brief's Carbon rule: Carbon through Carbon React, never "our own code, never the packages"

**Decision:** `UI-STANDARDS.md`, the engineering document's UI row and framework sentence, the brief's Direction and accessibility Constraint, and the profile's Carbon line cite the Carbon rule in the root brief's Constraints (2026-11-26 — UVT-7, `c66ffdd1`) rather than restate it; the Runtime line names React from VH-251; the Harness line is shortened, its obligations kept — on "everything approved" (2026-11-26 — PLAN-11).

**Rationale:** VH-249's signed-lines criterion, its last part. Replaced: UI-STANDARDS.md's "matched in the project's own code and never installed as a package" and its token table's "never installed as a package"; `project/engineering.md`'s UI row ("Vanilla TS + our own components … never the Carbon packages", now React and Carbon React from VH-251, vanilla TS until then) and "no CSS library" (now none but Carbon React's styles); the brief's "Carbon productive design in our own code" (Direction) and "implemented in our own code" (Constraints); the profile's "our own code, never the packages". The Runtime line gains "React from VH-251". The Harness line takes the parent's shorter wording, nothing dropped: hooks kept by hand, never by `tools/harness.mjs`, the ledger over a harness's memory. UI-STANDARDS.md is 2,399 of its 2,400 words. The migration census keeps its dated rows. The Gate line was step 12's.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The JSDoc pack on the Finisher's .mjs scripts and check-links.mjs, by the root's compiler; the ratchet starts at 0

**Decision:** the JSDoc pack's ratchet, digest and configuration, adapted to `scripts/**/*.mjs` and `check-links.mjs` (the stock pack selects `src/**/*.js`), measured by the root's runner, start at 0 errors and run in `npm run typecheck` — on "everything approved" (PLAN-11).

**Rationale:** VH-249's JSDoc criterion. `tools/jsdoc-ratchet.mjs` and `project/digests/jsdoc.md` are canon v5.0.3's (`d599678`) byte for byte, never edited. `tsconfig.jsdoc.json` is the pack's but two fittings: `include` takes the criterion's files, the nine `.mjs` scripts under `scripts/` and `check-links.mjs` (the pack's copied a11y harness, `eslint.a11y.mjs`, `tools/`, `pm_skills/` and `reviews/` are not the Finisher's scripts; `eslint.config.js` is configuration ESLint loads and validates on every gate run), and `types` takes `node`, the root's `@types/node`, since the scripts are Node's; `lib` stays the pack's, DOM included (dropped, Node's `fetch` types give four TS2339 errors in `run-in-engines.mjs`, where parsed JSON becomes `unknown`). `node ../scripts/jsdoc-ratchet.mjs --init` (UVT-7's runner, the root's TypeScript 6.0.3) recorded `project/jsdoc-baseline.json`: 0 errors, `--listFilesOnly` naming the ten inputs and the `verdict.d.mts` they import. `typecheck`, which the gate runs, gains the ratchet after the two compiler checks; the profile's JSDoc line, its Standards entry citing the digest's rules 1, 3 and 4, the Gate line naming `npm run typecheck`, and the rules' By-task row are intake's wording.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The app opinion's record: the forms kind, its digest and By-task row

**Decision:** the profile's App opinion line reads forms, 2026-11-26, the pack's app-opinion digest adopted in Standards with the kind and level, and the rules' By-task row as the pack gives it; the pack's files wait for VH-250 — on "everything approved" (PLAN-11).

**Rationale:** VH-249's criterion for the app pack's record. `project/digests/app-opinion.md` is canon v5.0.3's (`d599678`) `app/project/digests/app-opinion.md`, byte for byte, 644 words as the checker counts them within the row's 650; ledger.mjs 3.28 fails the line without it. The Standards rule names the forms kind as the digest states it, React and Carbon React rendering the interface and plain TypeScript the engine, and its level, AAA aimed at with an AA failure blocking; the profile's WCAG 2.2 AAA standard still governs. Set 1's record is step 4's `project/app/set1.json` (`817b00fb`); its T3 warning, ESLint 9 past its end of life on 2026-08-06, is the parent's UVT-7.2, the jsx-a11y conflict, re-checked at each re-certification. The pack's Gate line comes in turn: `test` is already in the gate; this item's JSDoc step checks the `.mjs` scripts; VH-250 brings the core and application type checks and `boundaries`; `a11y` enters with VH-251's first ported journey.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The accessibility pack copied at extended depth, AAA, its harness typechecked and linted as UVT-7 proved

**Decision:** canon v5.0.3's `a11y/install.mjs` copies the pack's 40 files at extended depth and writes `project/a11y/coverage.json` at AAA, every feature unknown, its two `docs/` documents as the owner approved (PLAN-12.3 retired); UVT-7's harness recipe: `tests/a11y/tsconfig.json` on the root's a11y layer listing the eight copied files, run by `npm run typecheck`, our own there in the strict project, `layers.a11yHarness()` in the ESLint config with the eight read by its project service, seven packages declared at the root's specifiers, linked by each `a11y*` script, the preview on 127.0.0.1 — on "everything approved" (PLAN-11) and the orchestrator's ruling of 2026-11-27.

**Rationale:** VH-249's criterion for the copy step's own commit. The installer, run from the spike's canon at `d599678` (pm-skills 5.0.3) with `--to finisher --depth extended --level AAA`: 40 copied, 0 unchanged, 0 kept, no conflict; its log is in the writer's lane. The harness: `tsc --showConfig -p tests/a11y` lists the eight copied TypeScript files, by name, so the five checks its layer turns off reach no file of ours, and `tsc --noEmit -p tests/a11y` reports no diagnostic; the Finisher's `tsconfig.json` takes `tests/a11y` and excludes the eight, so an authored file there is checked strictly (a probe's possibly-null `focus()` failed it); `npm run typecheck` runs both projects. `eslint tests/a11y` lints twelve files, the eight and the four `.mjs`, with no message; the layer names only the copied files, so the Finisher's own tests keep every rule (the probe's `any` failed them); a local block after the layer turns ESLint's project service on for the eight, which the layer's untyped set had left off, and a parser probe finds each in `tests/a11y/tsconfig.json`'s program, type-checked rules still off. The seven (`@axe-core/playwright`, `@guidepup/guidepup`, `@guidepup/setup`, `@playwright/test`, `axe-core`, `eslint`, `eslint-plugin-jsx-a11y`) are the installer's Set 1 candidates, already pinned at the root (UVT-7): declared with the root's own specifiers, linked to the root's install by `scripts/link-root-install.mjs`, so no dependency is added and nothing installs twice. The four scripts are `a11y`, `a11y:sample`, `a11y:doctor` and `a11y:extended`. Left by hand, as intake lists: the profile's Accessibility testing line and the rules' By-task row come with the baseline, the next step, with the transition; `npm run a11y` enters the gate in VH-251, against the new interface (the criterion); `eslint.a11y.mjs`'s import stands as the root's jsxA11y layer, the same strict set over JSX and TSX, which VH-250 takes up with the root's lint layers (its criterion), the runner reading the file for its credits. The pause on UVT-7's close: the orchestrator's ruling treats UVT-7's step 5, `c66ffdd1`, as its close, its content steps on main and only its record wording and a CI-only root test left.

**Supersedes:** 2026-11-27 — VH-249 — Started on UVT-7's landed steps 1 and 2; the pack steps wait for UVT-7's close

**Deferred:** none

## 2026-11-27 — VH-249 — The engineering rules and signed lines name the four direct runtime dependencies the corrected specification allows; any other still stops and asks

**Decision:** the rules' dependency line and the profile's Dependencies line name the four direct runtime dependencies, mediabunny, react, react-dom and @carbon/react; the brief's dependency Constraint, the engineering document's Dependency policy, DEV-INFRASTRUCTURE.md's table and the README's third invariant give mediabunny to the media pipeline and the other three to the interface, and the house digest names the three for the interface; any other direct one stops and asks; the brief's Direction drops "the one"; DEV-INFRASTRUCTURE.md's routed budget 4,600 to 4,700 words; the profile, rules and brief signed as delegated — on the parent's PLAN-11, which superseded "one runtime dependency", its UVT-7 and the owner's "everything approved" of 2026-11-26, after his correction of specification §3.1.

**Rationale:** VH-249's criterion on the engineering rules, each replacement citing the parent's dependency decision (UVT-7 under PLAN-11: PLAN-11 superseded "one runtime dependency", UVT-7 pinned the three at exact versions in Set 1), sequenced after the owner's own §3.1 and rationale §7 landed, so no dependency line contradicts the authoritative specification. "Any other", not "a fifth", so a substitute package stops and asks too; "direct", as §3.1 says, since the four bring packages of their own (React DOM's `scheduler`). Left for after UVT-7's close, as they cite the parent's Carbon rule and still describe today's interface, not the rebuild's: "no CSS library" and the stack's UI row in the engineering document, `UI-STANDARDS.md`, the profile's Standards line and the brief's Carbon constraint. The rules' Always goes from 399 to 400 words, its guideline, "the frozen canon record" becoming "frozen canon record". DEV-INFRASTRUCTURE.md stood at 4,596 words; the three rows and the audit's scope, the whole production tree, take it to 4,654. Mended beside: the stack row cites the Dependency policy, `scripts/strings-sheet.mjs` drops "the profile's one-dependency rule", and `NEXT_STEPS.md` dates its audit statement to 2026-11-26, before Set 1. The brief's Signed line, last signed 2026-10-02, is now delegated too. Read estimate after: 3,720 of 4,000.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The owner's three prose corrections applied in docs/, as approved: specification §3.1, rationale §7, the init prompt's line 44

**Decision:** the owner applied Proposals 1, 2 and 4 himself in `docs/01-specification.md` §3.1 (the Interface row and the dependency sentence), `docs/02-technical-rationale.md` (§7) and `docs/04-init-prompt.md` (line 44), each checked word for word against the texts he approved, committed with the record; wishes PLAN-12.1, PLAN-12.2 and VH-249.1 retired, paid — on his answers of 2026-11-26 and his edits of 2026-11-27.

**Rationale:** He made the edits from copy-and-paste steps in VH-249's worktree, a session never editing `docs/` (VH-249's first criterion); the session compared each file with HEAD plus the approved replacement, byte for byte, and all three were identical (the texts in VH-249's Notes). Budgets: the specification 8,189 of 8,200 words, the rationale 2,599 of 2,600, as the owner-questions lane measured. PLAN-12.1 — retired — paid by the specification's correction; PLAN-12.2 — retired — paid by rationale §7; VH-249.1 — retired — paid by the init prompt's line 44. PLAN-12.3 stays open until the accessibility installer writes its two documents, after UVT-7's close.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The architecture record at project/architecture.md: the system context and the four containers as they run, routed by the template's row

**Decision:** `project/architecture.md`, from the pack's template, records the system context (staff and students, the maintainer, the device's file system, the user's email app, GitHub Pages and Xerte with their two builds) and the containers as they run in the user's browser (the page, the job worker, OPFS, the service worker), each level with its text alternative, routed by the template's By-task row; wish VH-249.3 records that a branding master's path names its resolution tier — on the owner's word of 2026-11-26, "everything approved" (the parent's PLAN-11).

**Rationale:** VH-249's criterion, after step 5 freed the path. Drawn from the code, not the folders: the page drives `src/workers/job.worker.ts` by `src/workers/protocol.ts` (`inspect`, `preflight`, `process`, `cancel`; `stage` and `processed` back, the result an OPFS-backed file); the worker fetches the chosen branding clip and streams into OPFS, keeps a finished job's directory for the page, disposes of a cancelled one and at its start retries any no tab holds (`src/media/opfs.ts`); the page saves by the file picker, streaming, or by a download it cannot see finish, the result kept until the user discards it (`src/media/save.ts`, `src/main.ts`); the host serves the first load, then the page registers the service worker, production builds only, which precaches the files and branding masters (`src/offline/`). The guarantee stated is the true one: processing uploads no media and no filename, but a fetched master's path names its resolution tier, a media characteristic, now wish VH-249.3 for the owner; the problem report is a `mailto:` draft the user sends, or Copy's clipboard text, which may hold media characteristics (specification §11). GitHub Pages serves the preview built from `main`; Xerte serves the flat release package the maintainer uploads, 0.3.1's upload pending (VH-14), so its offline check waits for a later one (VH-161). The row is the template's, 400 words, inside the rules' 650; the template's comment is shortened. This commit also writes VH-250's dated Note: the escape layer's 532 errors (the parent's UVT-7 and wish UVT-7.3).

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — Today's architecture document moves to project/engineering.md, its route for code changes kept, so the architecture record can take its path

**Decision:** `project/architecture.md`, the Finisher's own engineering document, moves verbatim to `project/engineering.md`, its heading "Engineering — UoN Video Finisher", every live reference mended and its By-task row for code changes kept at 3,100 words, so the pack's architecture record can take `project/architecture.md` next — on the owner's word of 2026-11-26, "everything approved" (the parent's PLAN-11).

**Rationale:** The architecture record's README: a project whose own document holds that path moves it first, by its own decision; VH-249's criterion asks the move first, then the template filled. Mended: the rules' By-task row; the README's link to "Known constraints in the dependency"; the history index's "carried live as" line, which names the old filename and date; `src/media/inspect.ts`'s comment; the Context links in VH-249 and VH-250. Left as they stand, being dated records of their day: the migration's census and inventory (2026-10-01), the shipped VH-225's item file, the decisions, their archives and the trajectory. No content changed but the heading; Git records the move as a rename.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — Node ^22.19.0 || ^24.0.0 || >=26.0.0 as at the root, and Set 1's signed record as project/app/set1.json

**Decision:** `package.json`'s `engines` and the profile's Runtime line read Node `^22.19.0 || ^24.0.0 || >=26.0.0`, the root's (UVT-7), and `project/app/set1.json` carries Set 1's signed record, the same as UVT-7's and byte-identical to Name Graphics' file, `{ "signed": "2026-11-26", "keep": null, "endOfLife": { "eslint": "2026-08-06", "node": "2027-04-30" } }`; the profile signed as delegated — on the owner's word of 2026-11-26, "everything approved" (the parent's PLAN-11).

**Rationale:** The Finisher has had no install of its own since VH-226, and its old range admitted Node versions Set 1 cannot support: UVT-7 found Set 1's lockfile failing a package's `engines` on 22.18.0 (undici) and on 20.19.0 (ten), and ran the root gate, this folder's included, green on Node 22.19.0 and 24.21.0. The record's dates are UVT-7's: ESLint 10.0.0's publication plus six months' maintenance for 9, Node 22's end of support; the checker reads the file once the profile's App opinion line is written, a later step of this item, and will then warn that ESLint 9 is past its date (the parent's wish UVT-7.2). This step's gate ran on Node 24.21.0.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The Finisher's model policy, the parent's under its own name, and its Codex hooks, written by hand and checked in a fresh checkout

**Decision:** the Finisher keeps `project/model-policy.md`, the parent's policy (UVT-7) word for word but its title and Signed line, routed from the rules file and signed as delegated, and a Codex hooks file, `.codex/hooks.json`, written by hand: the session and handover hooks with `--harness codex` at `$(git rev-parse --show-toplevel)/finisher/tools/`, each trusted and firing once per matching event, exit 0, in a fresh clone — on the owner's word of 2026-11-26, "everything approved" (the parent's PLAN-11).

**Rationale:** The policy: every step of an item its own commit, Claude's model and effort in its `Verify:` line, Codex on `gpt-6.2-astra`, read-only, reviewing the candidate diff before it lands and rechecking after fixes, the revision named in the `Checked:` line; its rules row is the parent's (400 words, the owner signs the policy), inside the rules' new 650. It meets the policy-and-hooks prerequisite of wish VH-226.2, whose line now says so; its 26 points stay open, after Phase 12. The hooks are the parent's set with the Finisher's paths: the sensor at a compaction and at a start, the handover notice at startup or clear, the sensor after each tool; Git names the root, since Codex runs a hook from the folder it was opened on, sets no project variable, and `tools/harness.mjs` writes an absolute path (UVT-7, UVT-6.3). A chat opened on `finisher/` also loads the root's `.codex` layer, whose hooks stand aside there (UVT-7); a chat on the root does not load this one. The fresh-checkout check, 2026-11-27, Codex CLI 0.171.0: a new clone of origin/main at `8fc7cf9f` in `/Users/joe/UoN-Video-Tools-spike/vh249-codex-fresh`, its own `npm ci`, the candidate copied in (SHA-256 `24b0b5b4…993a`); `codex exec --trust` trusted the project's layer; each of the four hooks was viewed and trusted in Codex's own `/hooks` screen, driven in GNU screen (`vh249-codex-fresh-trust/`); then from `finisher/`, with no bypass flag and a `node` shim logging each hook's folder, event and exit (`vh249-codex-fresh-hooks.log`): the start sensor and the handover notice each fired once, the tool sensor once per tool call (two) and the compaction hook once per forced compaction (two), every one exit 0 and every one `finisher/tools/…`; no root script ran. The commands as run: `vh249-codex-fresh-commands.md`; in `~/.codex/config.toml` the run's nine tables naming the clone were removed after it, and eight that the concurrent VNG-14 check wrote for its own clone were left for that session. What a person sees in a live chat stays the owner's (VH-249.2).

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The word budgets before the stack's lines: the rules' Always trimmed to 399 words, shipping VH-248; the profile 500 words, the rules 650

**Decision:** the rules' Always, with its Environment, goes from 451 words to 399, inside its 400 guideline, no obligation weakened, shipping VH-248; the profile's Budget line raises the profile from 400 to 500 words and the rules from 600 to 650, the total 4,000 unchanged, so the stack's lines fit; both files signed as delegated — on the owner's word of 2026-11-26, "everything approved" (the parent's PLAN-11).

**Rationale:** VH-249's criterion: the profile at 398 of 400 and the rules at 598 of 600, so compress or change the Budget line, signed, before any pack line or By-task row. Both, since compression alone cannot hold what comes: the profile gains the Accessibility testing, App opinion and JSDoc lines, two digests in Standards and longer Runtime, Dependencies, Gate and Harness lines, to be held within the 91 words free; the rules gain the model policy's, the accessibility guide's, the app-opinion and JSDoc digests' and the architecture record's rows and a longer dependency line, about 70 words. The trim: "no fetch, upload, beacon or analytics call" becomes "no network or analytics call"; the secrets sentence keeps "no secret in the bundle" here, and its source, URL and log ban and its "rotated first, then a `[!]` line" move to the profile's Secrets line, which now reads "then a `[!]` line and a decision"; "harness memories are not the record" is the profile's Harness line; `package-lock.json` leaves the protected paths, the Finisher keeping none since VH-226 (`node_modules/` stays: Vite writes `finisher/node_modules/.vite`); the history pointer, the preflight's examples and its section name go (the pointer to DEV-INFRASTRUCTURE.md stays); "a vibe coder" goes from the owner's line; the rest is wording ("Measure loudness on source content only, never the joined timeline", "before use" for "before anything trusts it", the logger's clause reordered). Every deadline stands: search before proposing, warn before processing starts, no orphaned OPFS data. D9's line stays word for word; the profile's comment now defers to its Budget line. Read estimate after: 3,609 of 4,000 (profile 409, rules 553). VH-248's line is struck, its trajectory line under Phase 12.

**Supersedes:** none

**Deferred:** none

## 2026-11-27 — VH-249 — The owner's disposition of the protected documents: all four corrections approved as written

**Decision:** the owner approves PLAN-12.1 (specification §3.1, an Interface row and the dependency sentence), PLAN-12.2 (rationale §7), PLAN-12.3 (the a11y pack's `accessibility.md` and `extended.md` in `docs/`) and VH-249.1 (the init prompt's line 44) as written; he makes the three prose edits, the installer writes the two documents, and VH-250 needs only VH-249 — on the owner's four answers of 2026-11-26, quoted below.

**Rationale:** Asked one at a time on 2026-11-26 by the owner-questions sub-chat, after Codex (gpt-6.2-astra, read-only) approved the wording, revision 3, on its third review; his answers verbatim: Q1, PLAN-12.1, "Approve as written (Recommended)"; Q2, PLAN-12.2, "Approve as written (Recommended)"; Q3, PLAN-12.3, "Approve, in docs/ (Recommended)"; Q4, VH-249.1, "Correct the line (Recommended)"; no notes added (the orchestrator's lane, `VH-249/owner-answers.md` and `proposals.md`). The texts: §3.1 gains the row "Interface — React and Carbon React (`react`, `react-dom`, `@carbon/react`) — MIT; Apache-2.0" and "No runtime dependency outside Mediabunny." becomes "Mediabunny is the media pipeline's only direct runtime dependency. The interface uses `react`, `react-dom` and `@carbon/react` (PLAN-12; rationale §7). Any further direct runtime dependency stops and asks."; the rationale gains §7, "Why React and Carbon React for the interface", after §6, its §2.2 unchanged; the init prompt's line 44 names Mediabunny the media pipeline's only direct runtime dependency and the interface's React and Carbon React. The two pack documents are canon v5.0.3's, unchanged, protected under the rules' `docs/*.md` line, no change to that rule. A session never edits `docs/` (VH-249's first criterion): the owner applies Proposals 1, 2 and 4 from copy-and-paste steps in VH-249's worktree, checked word for word before they are committed, which retires PLAN-12.1, PLAN-12.2 and VH-249.1; the installer's copy retires PLAN-12.3. Budgets after the edits: specification 8,189 of 8,200, rationale 2,599 of 2,600. VH-250's line drops its wait on the owner and keeps "blocked: VH-249".

**Supersedes:** none

**Deferred:** VH-250

## 2026-11-27 — VH-249 — Started on UVT-7's landed steps 1 and 2; the pack steps wait for UVT-7's close

**Decision:** VH-249 starts before UVT-7 closes, on the orchestrator's ruling of 2026-11-27, because UVT-7's landed steps 1 and 2 (`d88d7d0c`, `8fc7cf9f`) carry what its first steps need; its accessibility pack's copy, with that harness's TypeScript project and lint layer, its JSDoc ratchet and configuration, and any line citing the parent's Carbon rule wait for UVT-7's close.

**Rationale:** The orchestrator's ruling of 2026-11-27. UVT-7's step 1 laid the root's model policy and Codex hooks, its step 2 Set 1 at the one install and Node `^22.19.0 || ^24.0.0 || >=26.0.0`; its steps 3 to 5 (the base configs and typecheck projects, the entry check, the pack tools' reach to the root install and the JSDoc runner, the signed lines and the Carbon rule stated once) are in another writer's worktree. So the budgets, the model policy, the Codex hooks, Node, the engineering rules and the architecture move go first; the rest needs what UVT-7's close brings at the root: the base configs and typecheck projects the harness's TypeScript project extends, the entry check, the pack tools' reach to the root install and the JSDoc runner, and the Carbon rule stated once. VH-249 consumes those; the Finisher's own five-project split and entry stay VH-250's. The ruling acts on the owner's word of 2026-11-27, "open additional sub chats when needed, dont pause by asking". It supersedes PLAN-12 in one point only, the start's timing (VH-249 after UVT-7 lays the base configs and signed constraints); PLAN-12's Items and order otherwise stand. The backlog line is `[~]`, blocked for the rest on UVT-7's close.

**Supersedes:** 2026-11-26 — PLAN-12 — Phase 12, the full pm-skills stack: the Finisher rebuilt on the app opinion's forms kind, React and Carbon React, before VH-129

**Deferred:** none

## 2026-11-26 — PLAN-12 — Phase 12, the full pm-skills stack: the Finisher rebuilt on the app opinion's forms kind, React and Carbon React, before VH-129

**Decision:** Phase 12 runs first: the packs and signed lines (VH-249), the forms kind's layout once the owner has approved the specification's correction (VH-250), the interface in React and Carbon React after the pilot (VH-251), accessibility in the gate and the close (VH-252), each step reviewed by Codex on gpt-6.2-astra; VH-129 waits for this phase and the parent's close, UVT-9 — on the owner's word of 2026-11-26 in the parent's PLAN-11.
**Items:** VH-249, VH-250, VH-251, VH-252
**Rationale:** The parent's PLAN-11 of 2026-11-26 holds the owner's words, his answers and the trial, and orders the work across the ledgers: after the parent's UVT-7 lays Set 1, the Node range, the base configs and the signed constraints at the root. Here the Finisher takes every pack that fits in full: the accessibility pack at extended depth, level AAA; the app opinion's forms kind (its brief calls it "a conveyor with one cut, not an editor"), with React and @carbon/react as runtime dependencies beside mediabunny, which supersedes the one-runtime-dependency rule, the profile's Carbon line ("never the packages"), and the brief's Direction and Constraints on the one runtime dependency and Carbon in our own code, once VH-249 rewrites and signs them, delegated on the owner's "everything approved"; JSDoc on the scripts; the architecture record, today's document moved first; no promptfoo. The phase is numbered 12 for its plan's ID, as the checker finds a closed phase's plan by its number. The protected documents are never edited by a session: their corrections are wish lines for the owner, and his approval is the `[!]` on VH-250, since VH-250 copies the forms starter with its React entry. Today's interface is measured by the accessibility pack first, its features, snapshots and report kept as the baseline the rebuild must meet; it stays on the preview until the rebuilt one passes the same journeys, which run in this gate against the new interface before the switch. Wish VH-226.2's model-policy condition is paid by VH-249; its 26 points stay waiting, after this phase. Codex's review of the draft plan (gpt-6.2-astra, 2026-11-26) shaped the items: the specification's own prohibition (section 3) answered before React enters; the budgets compressed first; the pack's configs merged, never beside the Finisher's; every test ported by behaviour, none deleted or skipped; the root's offered checks taken up here under VH-250; VH-251 after the pilot (VNG-15). Its review of the record moved the owner's approval before VH-250, put the ported journeys in the gate before the switch, named the same-basename trap and the five typecheck projects, the baseline's snapshots and features, the Codex hooks' fresh-checkout check and the brief's Constraints. PLAN-10's timing is superseded: VH-129 no longer waits only on pm-skills 5.0.3's refresh but on this phase and the parent's UVT-9; the rest of PLAN-10, the student edition and the register, stands.
**Supersedes:** 2026-11-26 — PLAN-10 — The student edition out of the Icebox, and the Finisher's words to join a translation register every tool shares, both after pm-skills 5.0.3
**Deferred:** VH-129, VH-247

## 2026-11-26 — VH-226 — Closed: the Finisher is `finisher/` in djDAOjones/UoN-Video-Tools, on the root's one install, its common code in `shared/`

**Decision:** VH-226 closes: the Finisher lives in `finisher/` of djDAOjones/UoN-Video-Tools with its whole history and tags, beside Name Graphics, on the root's one install, its core and Carbon tokens from `shared/`, its preview at `/UoN-Video-Tools/finisher/`; its docs say so and every leftover is a line — because each acceptance criterion is met or named as a person's to see.

**Rationale:** What moved, by RESTRUCTURE-LOG.md at the root: the working copy into `finisher/` and `.git` up to the root (`5b58ac1b`, 15,181 renames, every one R100, `git write-tree --prefix=finisher/` equal to the old tree `ec7de538`, 100755 put back on the 109 paths that had it, the two load logs under `reviews/2026-10-25/` that `*.log` ignores force-added, deliberately, and left tracked); the lockfile and `.github/` to the root (`eaaf1c92`, no package's version changed); the deploy taking in Name Graphics (`71700ba1`); the repository renamed on the owner's word; pm-skills 5.0.2 and 5.0.3 taken with Name Graphics; the boundary rule (`977d39c2`), the shared core and tokens (`9ad7635d`), the shared tool configs (`5fceceb4`) and D9 signed (`224d8be5`); in stage 7 the docs and paths and wishes VH-226.1 to VH-226.8 (`b8ce89a8`); and the signed lines, the entry below. Proofs: `samples/` identical to its stage-1 list before and after, 34 files, 17,341,222,454 bytes; `pm_skills/` unchanged; the 0.3.1 zip's sha256 unchanged in `release/`; every gate green at the baseline's counts (98 files, 2,001 passed, 1 skipped, the skip the baseline's); the preview read in Chrome, the worker at `/UoN-Video-Tools/finisher/` keeping its 30 files and controlling that folder only; the Xerte package flat, 36 files, a job run from a nested path; nothing uploaded. Only a person can see, each a line: the hooks once in a live chat on this folder (VH-226.3), Save and the outputs frame by frame (VH-226.4), the worker's first-visit install in the owner's Chrome (VH-226.5), the Xerte upload (VH-14). The owner is told where each tool lives, the addresses, that old chats cannot be resumed and that two chats need a second clone by the orchestrator chat, and in writing in `README.md` and `NEXT_STEPS.md`. Wish VH-116.1 — retired — paid: `project/structure.md` rewritten by hand with a role for `src/i18n/`, `reviews/2026-10-18/` and every other directory. Old absolute paths in decisions and `reviews/` are history and stay. Digest rule applied: house conventions, tool configs at the root, each tool extending them and adding only what it alone needs, its gate green from its own folder.

**Supersedes:** none

**Deferred:** VH-129, VH-247

## 2026-11-26 — VH-226 — The signed lines after the move: the Repository and Harness lines and the rules file's title, signed

**Decision:** the profile's Repository line names <https://github.com/djDAOjones/UoN-Video-Tools>, folder `finisher/`; its Harness line says the hooks are hand-kept, never regenerated by `tools/harness.mjs`; the rules file is titled "Rules — UoN Video Finisher"; both signed 2026-11-26 — on the owner's word of 2026-11-26, "Sign all three (Recommended)".

**Rationale:** Below the repository's root `tools/harness.mjs` writes the tool's folder into the hook's path (`${CLAUDE_PROJECT_DIR}/finisher/tools/…`), right only for a chat on the root, so the hand-kept hooks stand (RESTRUCTURE-LOG.md, stage 3, point 5; the parent's wish UVT-6.3); that reason stays here, the profile being 398 words of its 400. "Then verified in the client" goes with the generated settings; the sentence signed on 2026-11-12 (V31-REFRESH-4) stays word for word. Wish VH-225.4 — retired — paid: the title. The rules' Always, with its Environment, stays at 451 words against its 400-word guideline, inside the 600-word budget, on the owner's word of 2026-11-26, "Leave it, log a follow-up (Recommended)": the warning stands and VH-248 trims it later with the owner's signature then. No standard is touched.

**Supersedes:** none

**Deferred:** VH-248
